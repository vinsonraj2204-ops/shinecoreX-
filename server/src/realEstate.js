/**
 * Real estate integration module for shinecoreX.
 *
 * Implements the endpoints consumed by the real_estate Python backend:
 *   GET  /api/integrations/real-estate/properties
 *   PUT  /api/integrations/real-estate/conversations/:id
 *   GET  /api/integrations/real-estate/conversations/:id/control
 *   POST /api/integrations/real-estate/conversations/:id/site-visit-bookings
 *   GET  /api/public/site-visit-bookings/availability
 *   POST /api/public/site-visit-bookings/status/:reference/request-human-chat
 *   GET  /api/customer-chat/messages
 *
 * Also implements internal admin endpoints for CRM notification management.
 */

import { Router } from 'express'
import { randomBytes } from 'crypto'
import { v4 as uuidv4 } from 'uuid'
import { prisma } from './prisma.js'
import { sendBookingEmails } from './bookingMailer.js'

// ── constants ─────────────────────────────────────────────────────────────────
const INTEGRATION_TOKEN = process.env.CRM_INTEGRATION_TOKEN || ''
const RESPONSE_DEADLINE_HOURS = 24

// ── helpers ───────────────────────────────────────────────────────────────────
function successJson(res, data, status = 200) {
  return res.status(status).json({ success: true, data })
}

function errorJson(res, status, message) {
  return res.status(status).json({ success: false, error: { message } })
}

/** Verify the integration bearer token supplied by the Python backend. */
function requireIntegrationToken(req, res, next) {
  if (!INTEGRATION_TOKEN) {
    return errorJson(res, 503, 'CRM integration token is not configured.')
  }
  const auth = req.headers['authorization'] || ''
  const [scheme, token] = auth.split(' ')
  if (scheme !== 'Bearer' || token !== INTEGRATION_TOKEN) {
    return errorJson(res, 401, 'Invalid integration token.')
  }
  return next()
}

/** Generate a SCX-{20 hex chars} booking reference. */
function generateReference() {
  return `SCX-${randomBytes(10).toString('hex').toUpperCase()}`
}

/** Generate a URL-safe 43-character booking access token. */
function generateBookingToken() {
  return randomBytes(32).toString('base64url').slice(0, 43)
}

/** Emit a real-time notification to all connected CRM admin/employee sockets. */
let _io = null
export function attachSocketIO(io) {
  _io = io
}

function emitNotification(notification) {
  if (_io) {
    _io.to('crm-staff').emit('notification', notification)
  }
}

// In-memory conversation state store (extends to DB-backed per conversation).
// The Python backend pushes conversation state here and reads control mode.
const conversationStates = new Map()
// customer session tokens → { conversationId, messages[] }
const customerSessions = new Map()

function getConversationState(id) {
  return conversationStates.get(id) || { mode: 'ai', version: 1, waitingForEmployee: false }
}

function setConversationState(id, state) {
  conversationStates.set(id, state)
}

// ── router ────────────────────────────────────────────────────────────────────
const router = Router()

// ─── property inventory ───────────────────────────────────────────────────────
router.get('/integrations/real-estate/properties', requireIntegrationToken, async (req, res) => {
  try {
    const { location, bhk, transaction_type, page = '1', limit = '50' } = req.query
    const pageNum = Math.max(1, parseInt(page, 10) || 1)
    const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 50))
    const where = { isActive: true }
    if (location) where.location = { contains: location, mode: 'insensitive' }
    if (bhk) where.bhk = parseInt(bhk, 10)
    if (transaction_type) where.transactionType = transaction_type

    const [total, properties] = await Promise.all([
      prisma.property.count({ where }),
      prisma.property.findMany({
        where,
        orderBy: [{ location: 'asc' }, { price: 'asc' }],
        skip: (pageNum - 1) * limitNum,
        take: limitNum,
      }),
    ])

    return successJson(res, {
      properties: properties.map((p) => ({
        property_id: p.id,
        property_ref: `crm:${p.id}`,
        name: p.name,
        property_type: p.propertyType,
        location: p.location,
        full_address: p.fullAddress,
        price: p.price,
        transaction_type: p.transactionType,
        bhk: p.bhk,
        square_feet: p.squareFeet,
        bedrooms: p.bedrooms,
        bathrooms: p.bathrooms,
        amenities: p.amenities,
        parking: p.parking,
        furnishing: p.furnishing,
        availability: p.availability,
        possession_date: p.possessionDate,
        description: p.description,
        image_url: p.imageUrl,
        demo_data: false,
      })),
      alternatives: [],
      count: properties.length,
      total,
      page: pageNum,
      limit: limitNum,
    })
  } catch (error) {
    console.error('GET properties error:', error)
    return errorJson(res, 500, 'Failed to fetch property inventory.')
  }
})

// ─── conversation sync (PUT) ─────────────────────────────────────────────────
router.put('/integrations/real-estate/conversations/:id', requireIntegrationToken, (req, res) => {
  const { id } = req.params
  const control = getConversationState(id)
  // Accept the payload (messages, enquiry etc.) – stored in memory for now.
  // A production CRM would persist this to a Conversation model.
  return successJson(res, {
    control: {
      mode: control.mode,
      version: control.version,
      waiting_for_employee: control.waitingForEmployee || false,
    },
  })
})

// ─── conversation control (GET) ───────────────────────────────────────────────
router.get('/integrations/real-estate/conversations/:id/control', requireIntegrationToken, (req, res) => {
  const { id } = req.params
  const control = getConversationState(id)
  return successJson(res, {
    mode: control.mode,
    version: control.version,
    waiting_for_employee: control.waitingForEmployee || false,
  })
})

// ─── site visit booking creation ──────────────────────────────────────────────
router.post('/integrations/real-estate/conversations/:conversationId/site-visit-bookings',
  requireIntegrationToken,
  async (req, res) => {
    const { conversationId } = req.params
    const {
      property_id,
      customer_name,
      customer_email,
      phone,
      customer_requirements = '',
      starts_at,
      timezone = 'Asia/Kolkata',
    } = req.body || {}

    // ── 1. Validate inputs ────────────────────────────────────────────────────
    if (!property_id || !customer_name || !customer_email || !phone || !starts_at) {
      return errorJson(res, 400, 'Missing required booking fields: property_id, customer_name, customer_email, phone, starts_at.')
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer_email)) {
      return errorJson(res, 400, 'Invalid customer email address.')
    }

    // ── 2. Check property exists ───────────────────────────────────────────────
    let property
    try {
      property = await prisma.property.findUnique({ where: { id: property_id } })
    } catch (err) {
      console.error('Property lookup error:', err)
      return errorJson(res, 500, 'Database error while looking up property.')
    }
    if (!property) {
      return errorJson(res, 404, `Property ${property_id} not found.`)
    }

    // ── 3. Parse visit time ───────────────────────────────────────────────────
    const startsAt = new Date(starts_at)
    if (Number.isNaN(startsAt.getTime())) {
      return errorJson(res, 400, 'Invalid starts_at datetime.')
    }
    if (startsAt <= new Date()) {
      return errorJson(res, 400, 'Visit time must be in the future.')
    }
    const endsAt = new Date(startsAt.getTime() + 60 * 60 * 1000) // 1-hour visit slot

    // ── 4. Idempotency: check for duplicate booking (same conversation) ───────
    const existing = await prisma.siteVisitBooking.findFirst({
      where: {
        conversationId,
        status: { not: 'CANCELLED' },
      },
    })
    if (existing) {
      // Return the existing booking rather than creating a duplicate
      const emailStatus = await prisma.emailCommunication.findFirst({
        where: { bookingId: existing.id, emailType: 'CUSTOMER_CONFIRMATION' },
        orderBy: { createdAt: 'desc' },
      })
      return successJson(res, _formatBooking(existing, property, emailStatus))
    }

    // ── 5. Save booking in PostgreSQL ─────────────────────────────────────────
    let booking
    try {
      booking = await prisma.siteVisitBooking.create({
        data: {
          reference: generateReference(),
          conversationId,
          propertyId: property_id,
          customerName: customer_name,
          customerEmail: customer_email,
          customerPhone: phone,
          customerRequirements: customer_requirements,
          startsAt,
          endsAt,
          timezone,
          status: 'PENDING',
          bookingAccessToken: generateBookingToken(),
          responseDeadlineAt: new Date(Date.now() + RESPONSE_DEADLINE_HOURS * 60 * 60 * 1000),
        },
      })
    } catch (error) {
      console.error('Booking creation error:', error)
      return errorJson(res, 500, 'Failed to save booking.')
    }

    // ── 6. Update/create CRM lead ─────────────────────────────────────────────
    setConversationState(conversationId, {
      mode: 'ai',
      version: 1,
      waitingForEmployee: true,
    })

    // ── 7. Trigger real-time CRM notification (non-blocking) ─────────────────
    const notificationPayload = {
      id: uuidv4(),
      type: 'SITE_VISIT_BOOKING',
      title: 'New Site Visit Booking',
      message: `${customer_name} booked a visit to ${property.name} on ${startsAt.toLocaleDateString('en-IN', { timeZone: timezone })} at ${startsAt.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', timeZone: timezone })}`,
      metadata: {
        bookingId: booking.id,
        bookingReference: booking.reference,
        customerName: customer_name,
        customerEmail: customer_email,
        customerPhone: phone,
        propertyName: property.name,
        propertyLocation: property.location,
        startsAt: startsAt.toISOString(),
        timezone,
        conversationId,
      },
      createdAt: new Date().toISOString(),
      isRead: false,
    }

    // Persist notification for reconnected clients
    prisma.notification.create({
      data: {
        bookingId: booking.id,
        notificationType: 'SITE_VISIT_BOOKING',
        recipientRole: 'admin',
        title: notificationPayload.title,
        message: notificationPayload.message,
        metadata: notificationPayload.metadata,
      },
    }).catch((err) => console.error('Notification persistence error:', err))

    emitNotification(notificationPayload)

    // ── 8. Send emails (non-blocking, failures don't roll back booking) ───────
    let emailStatus = null
    sendBookingEmails({ booking, property }).then((results) => {
      emailStatus = results
    }).catch((err) => {
      console.error('Email sending error (non-fatal):', err)
    })

    // ── 9. Return booking to website ──────────────────────────────────────────
    return successJson(res, _formatBooking(booking, property, null), 201)
  }
)

// ─── availability check ───────────────────────────────────────────────────────
router.get('/public/site-visit-bookings/availability', async (req, res) => {
  const { organizationId, propertyId, startsAt } = req.query
  if (!propertyId || !startsAt) {
    return errorJson(res, 400, 'propertyId and startsAt are required.')
  }
  const visitTime = new Date(startsAt)
  if (Number.isNaN(visitTime.getTime()) || visitTime <= new Date()) {
    return successJson(res, { available: false, reason: 'Time is in the past.' })
  }
  // Check for conflicting confirmed bookings at the same property in the same 1-hour window
  const slotEnd = new Date(visitTime.getTime() + 60 * 60 * 1000)
  const conflict = await prisma.siteVisitBooking.findFirst({
    where: {
      propertyId,
      status: { in: ['PENDING', 'CONFIRMED'] },
      startsAt: { lt: slotEnd },
      endsAt: { gt: visitTime },
    },
  }).catch(() => null)
  return successJson(res, { available: conflict === null })
})

// ─── request human chat ───────────────────────────────────────────────────────
router.post('/public/site-visit-bookings/status/:reference/request-human-chat', async (req, res) => {
  const { reference } = req.params
  const bookingToken = req.headers['x-booking-token'] || ''
  if (!bookingToken) {
    return errorJson(res, 400, 'X-Booking-Token header is required.')
  }
  const booking = await prisma.siteVisitBooking.findUnique({ where: { reference } })
  if (!booking) {
    return errorJson(res, 404, 'Booking not found.')
  }
  if (booking.bookingAccessToken !== bookingToken) {
    return errorJson(res, 403, 'Invalid booking token.')
  }
  // Issue a customer session token for polling employee messages
  const sessionToken = randomBytes(32).toString('base64url').slice(0, 43)
  customerSessions.set(sessionToken, {
    conversationId: booking.conversationId,
    bookingId: booking.id,
    messages: [],
    createdAt: new Date(),
  })
  setConversationState(booking.conversationId, {
    mode: 'human',
    version: 2,
    waitingForEmployee: false,
  })
  return successJson(res, {
    success: true,
    token: sessionToken,
    assigned_employee: booking.assignedEmployee
      ? { fullName: booking.assignedEmployee }
      : null,
  })
})

// ─── customer chat polling ────────────────────────────────────────────────────
router.get('/customer-chat/messages', (req, res) => {
  const auth = req.headers['authorization'] || ''
  const [scheme, token] = auth.split(' ')
  if (scheme !== 'Bearer' || !/^[A-Za-z0-9_-]{43}$/.test(token || '')) {
    return errorJson(res, 401, 'Valid bearer token required.')
  }
  const session = customerSessions.get(token)
  if (!session) {
    return errorJson(res, 401, 'Session not found or expired.')
  }
  const afterId = req.query.after_id || null
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 100))
  const messages = session.messages || []
  const afterIndex = afterId ? messages.findIndex((m) => m.id === afterId) : -1
  const slice = afterIndex >= 0 ? messages.slice(afterIndex + 1) : messages
  const page = slice.slice(0, limit)
  const hasMore = slice.length > limit
  const nextAfterId = page.length ? page[page.length - 1].id : afterId
  return successJson(res, {
    data: page,
    meta: { has_more: hasMore, next_after_id: nextAfterId },
  })
})

// ─── CRM admin: notifications ────────────────────────────────────────────────
router.get('/admin/notifications', async (req, res) => {
  try {
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 50))
    const unreadOnly = req.query.unread === 'true'
    const where = unreadOnly ? { isRead: false } : {}
    const notifications = await prisma.notification.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: limit,
    })
    const unreadCount = await prisma.notification.count({ where: { isRead: false } })
    return successJson(res, { notifications, unreadCount })
  } catch (error) {
    console.error('GET notifications error:', error)
    return errorJson(res, 500, 'Failed to fetch notifications.')
  }
})

router.patch('/admin/notifications/:id/read', async (req, res) => {
  try {
    const notification = await prisma.notification.update({
      where: { id: req.params.id },
      data: { isRead: true, readAt: new Date() },
    })
    return successJson(res, notification)
  } catch {
    return errorJson(res, 404, 'Notification not found.')
  }
})

router.patch('/admin/notifications/mark-all-read', async (req, res) => {
  try {
    await prisma.notification.updateMany({
      where: { isRead: false },
      data: { isRead: true, readAt: new Date() },
    })
    return successJson(res, { marked: true })
  } catch (error) {
    console.error('Mark all read error:', error)
    return errorJson(res, 500, 'Failed to mark notifications.')
  }
})

// ─── CRM admin: site visit bookings ──────────────────────────────────────────
router.get('/admin/site-visit-bookings', async (req, res) => {
  try {
    const bookings = await prisma.siteVisitBooking.findMany({
      include: { property: true, emailCommunications: true },
      orderBy: { createdAt: 'desc' },
    })
    return successJson(res, bookings.map((b) => _formatBooking(b, b.property, b.emailCommunications?.[0])))
  } catch (error) {
    console.error('GET bookings error:', error)
    return errorJson(res, 500, 'Failed to fetch bookings.')
  }
})

router.get('/admin/site-visit-bookings/:id', async (req, res) => {
  try {
    const booking = await prisma.siteVisitBooking.findUnique({
      where: { id: req.params.id },
      include: { property: true, emailCommunications: true, notifications: true },
    })
    if (!booking) return errorJson(res, 404, 'Booking not found.')
    return successJson(res, _formatBooking(booking, booking.property, booking.emailCommunications?.[0]))
  } catch (error) {
    return errorJson(res, 500, 'Failed to fetch booking.')
  }
})

// ─── CRM admin: properties ────────────────────────────────────────────────────
router.get('/admin/properties', async (req, res) => {
  try {
    const properties = await prisma.property.findMany({ orderBy: { name: 'asc' } })
    return successJson(res, properties)
  } catch (error) {
    return errorJson(res, 500, 'Failed to fetch properties.')
  }
})

router.post('/admin/properties', async (req, res) => {
  try {
    const property = await prisma.property.create({ data: req.body })
    return successJson(res, property, 201)
  } catch (error) {
    console.error('Create property error:', error)
    return errorJson(res, 400, 'Failed to create property.')
  }
})

// ─── format helper ────────────────────────────────────────────────────────────
function _formatBooking(booking, property, emailComm) {
  const emailStatus = emailComm
    ? { status: _mapEmailStatus(emailComm.status), recipient: emailComm.recipientEmail }
    : { status: 'Pending', recipient: booking.customerEmail }

  return {
    id: booking.id,
    reference: booking.reference,
    conversationId: booking.conversationId,
    startsAt: booking.startsAt?.toISOString?.() ?? booking.startsAt,
    endsAt: booking.endsAt?.toISOString?.() ?? booking.endsAt,
    timezone: booking.timezone,
    status: booking.status,
    customerName: booking.customerName,
    customerEmail: booking.customerEmail,
    customerPhone: booking.customerPhone,
    customerRequirements: booking.customerRequirements,
    assignedEmployee: booking.assignedEmployee,
    bookingAccessToken: booking.bookingAccessToken,
    responseDeadlineAt: booking.responseDeadlineAt?.toISOString?.() ?? null,
    property: property ? {
      id: property.id,
      title: property.name,
      location: property.location,
      fullAddress: property.fullAddress,
    } : null,
    employee: booking.assignedEmployee
      ? { fullName: booking.assignedEmployee }
      : null,
    emailCommunication: emailStatus,
    createdAt: booking.createdAt?.toISOString?.() ?? null,
  }
}

function _mapEmailStatus(status) {
  const map = { PENDING: 'Pending', SENT: 'Sent', DELIVERED: 'Delivered', FAILED: 'Failed' }
  return map[status] || 'Pending'
}

export default router
