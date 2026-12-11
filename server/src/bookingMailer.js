/**
 * Email delivery for site visit bookings.
 *
 * Uses the same Gmail SMTP configuration as the existing mailer.
 * Tracks each email attempt in the EmailCommunication table.
 * Email failures never abort a saved booking.
 */

import nodemailer from 'nodemailer'
import { prisma } from './prisma.js'

const smtpTimeoutMs = 15_000

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function formatDate(date, timezone = 'Asia/Kolkata') {
  return new Date(date).toLocaleString('en-IN', {
    timeZone: timezone,
    dateStyle: 'long',
    timeStyle: 'short',
  })
}

function createGmailTransport() {
  const user = process.env.GMAIL_SMTP_USER?.trim() || process.env.MAIL_USER?.trim()
  const password = (process.env.GMAIL_SMTP_APP_PASSWORD || process.env.MAIL_APP_PASSWORD || '')
    .replace(/\s/g, '')
  const notifyEmail = process.env.NOTIFY_EMAIL?.trim() || process.env.ADMIN_EMAIL?.trim()

  if (!user || !password) {
    console.warn('[bookingMailer] GMAIL_SMTP_USER / GMAIL_SMTP_APP_PASSWORD not configured — emails skipped.')
    return null
  }
  if (!notifyEmail) {
    console.warn('[bookingMailer] NOTIFY_EMAIL / ADMIN_EMAIL not configured — admin notification emails skipped.')
  }

  return {
    senderAddress: user,
    adminRecipient: notifyEmail || user,
    transport: nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth: { user, pass: password },
      connectionTimeout: smtpTimeoutMs,
      greetingTimeout: smtpTimeoutMs,
      socketTimeout: smtpTimeoutMs,
    }),
  }
}

/** Build the customer confirmation email. */
function buildCustomerEmail({ booking, property, sender }) {
  const dateTime = formatDate(booking.startsAt, booking.timezone)
  const subject = 'Your Site Visit Request Has Been Received – shinecoreX'
  const text = [
    `Dear ${booking.customerName},`,
    '',
    'Thank you for reaching out to shinecoreX!',
    'Your site visit request has been received successfully.',
    '',
    `Property: ${property.name}`,
    `Location: ${property.location}`,
    `Visit Date & Time: ${dateTime}`,
    `Contact Number: ${booking.customerPhone}`,
    `Booking Reference: ${booking.reference}`,
    booking.customerRequirements ? `Additional Requirements: ${booking.customerRequirements}` : '',
    '',
    'Our team will contact you soon to confirm and coordinate your visit.',
    '',
    'Best regards,',
    'The shinecoreX Property Team',
  ].filter((line) => line !== undefined).join('\n')

  const html = `
<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;background:#fff;border:1px solid #e5eaf1;border-radius:8px">
  <div style="background:#1976d2;padding:24px 28px;border-radius:8px 8px 0 0">
    <h1 style="margin:0;color:#fff;font-size:20px">shinecoreX</h1>
    <p style="margin:6px 0 0;color:#cce0f8;font-size:14px">Site Visit Request Confirmation</p>
  </div>
  <div style="padding:28px">
    <p style="font-size:16px">Dear <strong>${escapeHtml(booking.customerName)}</strong>,</p>
    <p>Thank you for reaching out to <strong>shinecoreX</strong>! Your site visit request has been received successfully.</p>
    <div style="background:#f4f7fb;border-radius:6px;padding:18px 20px;margin:20px 0">
      <table style="width:100%;border-collapse:collapse">
        <tr><td style="padding:7px 0;color:#647087;font-size:14px;width:40%">Property</td><td style="padding:7px 0;color:#17233b;font-size:14px"><strong>${escapeHtml(property.name)}</strong></td></tr>
        <tr><td style="padding:7px 0;color:#647087;font-size:14px">Location</td><td style="padding:7px 0;color:#17233b;font-size:14px">${escapeHtml(property.location)}</td></tr>
        <tr><td style="padding:7px 0;color:#647087;font-size:14px">Visit Date &amp; Time</td><td style="padding:7px 0;color:#17233b;font-size:14px"><strong>${escapeHtml(dateTime)}</strong></td></tr>
        <tr><td style="padding:7px 0;color:#647087;font-size:14px">Contact Number</td><td style="padding:7px 0;color:#17233b;font-size:14px">${escapeHtml(booking.customerPhone)}</td></tr>
        <tr><td style="padding:7px 0;color:#647087;font-size:14px">Booking Reference</td><td style="padding:7px 0;color:#17233b;font-size:14px"><code style="background:#e8f0fe;padding:2px 6px;border-radius:4px">${escapeHtml(booking.reference)}</code></td></tr>
        ${booking.customerRequirements ? `<tr><td style="padding:7px 0;color:#647087;font-size:14px">Additional Requirements</td><td style="padding:7px 0;color:#17233b;font-size:14px">${escapeHtml(booking.customerRequirements)}</td></tr>` : ''}
      </table>
    </div>
    <p style="color:#43516b">Our team will contact you soon to confirm and coordinate your visit.</p>
    <p style="margin-top:24px">Best regards,<br><strong>The shinecoreX Property Team</strong></p>
  </div>
</div>`

  return {
    from: { name: 'shinecoreX Property Team', address: sender },
    to: booking.customerEmail,
    subject,
    text,
    html,
  }
}

/** Build the admin/internal notification email. */
function buildAdminEmail({ booking, property, sender, recipient }) {
  const dateTime = formatDate(booking.startsAt, booking.timezone)
  const subject = `New Site Visit Booking – ${booking.customerName} – ${property.name}`
  const text = [
    'New Site Visit Booking – shinecoreX',
    '================================',
    '',
    `Customer: ${booking.customerName}`,
    `Email: ${booking.customerEmail}`,
    `Phone: ${booking.customerPhone}`,
    '',
    `Property: ${property.name}`,
    `Location: ${property.location}`,
    `Visit Date & Time: ${dateTime}`,
    '',
    booking.customerRequirements ? `Requirements: ${booking.customerRequirements}` : '',
    '',
    `Booking Reference: ${booking.reference}`,
    `Booking ID: ${booking.id}`,
    `Conversation ID: ${booking.conversationId}`,
    `Assigned Employee: ${booking.assignedEmployee || 'Unassigned'}`,
    `Status: ${booking.status}`,
    '',
    'Please log in to the shinecoreX CRM to manage this booking.',
  ].filter((line) => line !== undefined).join('\n')

  const html = `
<div style="font-family:Arial,sans-serif;max-width:680px;margin:0 auto;color:#17233b">
  <h2 style="margin-bottom:4px">New Site Visit Booking</h2>
  <p style="color:#647087;margin-top:0">A new site visit request has been received.</p>
  <table style="width:100%;border-collapse:collapse;margin:16px 0">
    <tr style="background:#f4f7fb"><th colspan="2" style="text-align:left;padding:10px 12px;font-size:13px;letter-spacing:.5px">CUSTOMER DETAILS</th></tr>
    <tr><td style="padding:9px 12px;border-bottom:1px solid #e5eaf1;color:#647087;width:35%">Name</td><td style="padding:9px 12px;border-bottom:1px solid #e5eaf1">${escapeHtml(booking.customerName)}</td></tr>
    <tr><td style="padding:9px 12px;border-bottom:1px solid #e5eaf1;color:#647087">Email</td><td style="padding:9px 12px;border-bottom:1px solid #e5eaf1"><a href="mailto:${escapeHtml(booking.customerEmail)}">${escapeHtml(booking.customerEmail)}</a></td></tr>
    <tr><td style="padding:9px 12px;border-bottom:1px solid #e5eaf1;color:#647087">Phone</td><td style="padding:9px 12px;border-bottom:1px solid #e5eaf1">${escapeHtml(booking.customerPhone)}</td></tr>
    <tr style="background:#f4f7fb"><th colspan="2" style="text-align:left;padding:10px 12px;font-size:13px;letter-spacing:.5px">PROPERTY &amp; VISIT</th></tr>
    <tr><td style="padding:9px 12px;border-bottom:1px solid #e5eaf1;color:#647087">Property</td><td style="padding:9px 12px;border-bottom:1px solid #e5eaf1"><strong>${escapeHtml(property.name)}</strong></td></tr>
    <tr><td style="padding:9px 12px;border-bottom:1px solid #e5eaf1;color:#647087">Location</td><td style="padding:9px 12px;border-bottom:1px solid #e5eaf1">${escapeHtml(property.location)}</td></tr>
    <tr><td style="padding:9px 12px;border-bottom:1px solid #e5eaf1;color:#647087">Visit Date &amp; Time</td><td style="padding:9px 12px;border-bottom:1px solid #e5eaf1"><strong>${escapeHtml(dateTime)}</strong></td></tr>
    ${booking.customerRequirements ? `<tr><td style="padding:9px 12px;border-bottom:1px solid #e5eaf1;color:#647087">Requirements</td><td style="padding:9px 12px;border-bottom:1px solid #e5eaf1">${escapeHtml(booking.customerRequirements)}</td></tr>` : ''}
    <tr style="background:#f4f7fb"><th colspan="2" style="text-align:left;padding:10px 12px;font-size:13px;letter-spacing:.5px">BOOKING REFERENCE</th></tr>
    <tr><td style="padding:9px 12px;border-bottom:1px solid #e5eaf1;color:#647087">Reference</td><td style="padding:9px 12px;border-bottom:1px solid #e5eaf1"><code style="background:#e8f0fe;padding:2px 6px;border-radius:4px">${escapeHtml(booking.reference)}</code></td></tr>
    <tr><td style="padding:9px 12px;border-bottom:1px solid #e5eaf1;color:#647087">Assigned To</td><td style="padding:9px 12px;border-bottom:1px solid #e5eaf1">${escapeHtml(booking.assignedEmployee || 'Unassigned')}</td></tr>
    <tr><td style="padding:9px 12px;color:#647087">Status</td><td style="padding:9px 12px">${escapeHtml(booking.status)}</td></tr>
  </table>
  <p style="font-size:13px;color:#647087">Please log in to the shinecoreX CRM to manage this booking.</p>
</div>`

  return {
    from: { name: 'shinecoreX CRM', address: sender },
    to: recipient,
    subject,
    text,
    html,
  }
}

/**
 * Send both customer confirmation and admin notification emails.
 * Returns { customerEmailStatus, adminEmailStatus } – never throws.
 */
export async function sendBookingEmails({ booking, property }) {
  const mailer = createGmailTransport()
  if (!mailer) {
    // No SMTP config – record as Failed in DB
    await _trackEmail(booking.id, booking.customerEmail, booking.customerName,
      'Your Site Visit Request Has Been Received – shinecoreX',
      'CUSTOMER_CONFIRMATION', 'FAILED', '', 'SMTP not configured')
    return { customerEmailStatus: 'FAILED', adminEmailStatus: 'FAILED' }
  }

  const results = { customerEmailStatus: 'FAILED', adminEmailStatus: 'FAILED' }

  // ── Customer confirmation ─────────────────────────────────────────────────
  const customerEmailRecord = await _trackEmail(
    booking.id,
    booking.customerEmail,
    booking.customerName,
    'Your Site Visit Request Has Been Received – shinecoreX',
    'CUSTOMER_CONFIRMATION',
    'PENDING',
    '',
    '',
  )

  try {
    const customerMail = buildCustomerEmail({ booking, property, sender: mailer.senderAddress })
    const info = await mailer.transport.sendMail(customerMail)
    console.info(`[bookingMailer] Customer confirmation sent to ${booking.customerEmail}. MessageId: ${info.messageId}`)
    await _updateEmail(customerEmailRecord?.id, 'SENT', info.response || '', '')
    results.customerEmailStatus = 'SENT'
  } catch (error) {
    const errMsg = `${error?.code || 'SMTP'}: ${error?.message || 'Unknown error'}`
    console.error('[bookingMailer] Customer confirmation failed:', error?.code, error?.command)
    await _updateEmail(customerEmailRecord?.id, 'FAILED', '', errMsg)
  }

  // ── Admin notification ────────────────────────────────────────────────────
  const adminEmailRecord = await _trackEmail(
    booking.id,
    mailer.adminRecipient,
    'shinecoreX Admin',
    `New Site Visit Booking – ${booking.customerName}`,
    'ADMIN_NOTIFICATION',
    'PENDING',
    '',
    '',
  )

  try {
    const adminMail = buildAdminEmail({
      booking,
      property,
      sender: mailer.senderAddress,
      recipient: mailer.adminRecipient,
    })
    const info = await mailer.transport.sendMail(adminMail)
    console.info(`[bookingMailer] Admin notification sent to ${mailer.adminRecipient}. MessageId: ${info.messageId}`)
    await _updateEmail(adminEmailRecord?.id, 'SENT', info.response || '', '')
    results.adminEmailStatus = 'SENT'
  } catch (error) {
    const errMsg = `${error?.code || 'SMTP'}: ${error?.message || 'Unknown error'}`
    console.error('[bookingMailer] Admin notification failed:', error?.code, error?.command)
    await _updateEmail(adminEmailRecord?.id, 'FAILED', '', errMsg)
  }

  mailer.transport.close()
  return results
}

/** Retry failed emails for a booking – called from admin or scheduled job. */
export async function retryFailedEmails(bookingId) {
  const booking = await prisma.siteVisitBooking.findUnique({
    where: { id: bookingId },
    include: { property: true },
  })
  if (!booking) throw new Error('Booking not found.')
  return sendBookingEmails({ booking, property: booking.property })
}

// ── private helpers ────────────────────────────────────────────────────────────
async function _trackEmail(bookingId, recipientEmail, recipientName, subject, emailType, status, smtpResponse, errorMessage) {
  try {
    return await prisma.emailCommunication.create({
      data: {
        bookingId: bookingId || null,
        recipientEmail,
        recipientName,
        subject,
        emailType,
        status,
        smtpResponse: smtpResponse || '',
        errorMessage: errorMessage || '',
        sentAt: status === 'SENT' ? new Date() : null,
        failedAt: status === 'FAILED' ? new Date() : null,
      },
    })
  } catch (error) {
    console.error('[bookingMailer] Email tracking error:', error)
    return null
  }
}

async function _updateEmail(id, status, smtpResponse, errorMessage) {
  if (!id) return
  try {
    await prisma.emailCommunication.update({
      where: { id },
      data: {
        status,
        smtpResponse: smtpResponse || '',
        errorMessage: errorMessage || '',
        sentAt: status === 'SENT' ? new Date() : null,
        failedAt: status === 'FAILED' ? new Date() : null,
        updatedAt: new Date(),
      },
    })
  } catch (error) {
    console.error('[bookingMailer] Email status update error:', error)
  }
}
