import 'dotenv/config'
import express from 'express'
import cookieParser from 'cookie-parser'
import cors from 'cors'
import helmet from 'helmet'
import { rateLimit } from 'express-rate-limit'
import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { prisma } from './prisma.js'
import { authCookieName, clearAdminCookie, issueAdminCookie, requireAdmin } from './auth.js'
import { isNonDisposableEmail } from '../../shared/contactEmail.js'
import { sendInquiryEmails } from './mailer.js'
import realEstateRouter from './realEstate.js'

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET must be set to a random value of at least 32 characters.')
}

const app = express()
const allowedOrigins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean)

app.set('trust proxy', 1)
app.use(helmet())
app.use(cors((req, callback) => {
  const origin = req.header('Origin')
  if (!origin) return callback(null, { origin: false })

  let sameOrigin = false
  try {
    sameOrigin = new URL(origin).origin === new URL(`${req.protocol}://${req.get('host')}`).origin
  } catch {
    sameOrigin = false
  }

  if (!sameOrigin && !allowedOrigins.includes(origin)) {
    return callback(new Error('Origin is not allowed by CORS.'))
  }
  return callback(null, { origin: true, credentials: true })
}))
app.use(express.json({ limit: '20kb' }))
app.use(cookieParser())

const contactLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many messages were submitted. Please try again later.' },
})

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 8,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many sign-in attempts. Please try again later.' },
})

const serviceSchema = z.object({
  title: z.string().trim().min(2).max(100),
  slug: z.string().trim().min(2).max(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  category: z.string().trim().min(2).max(60),
  description: z.string().trim().min(10).max(600),
  features: z.array(z.string().trim().min(1).max(100)).max(12),
  icon: z.string().trim().min(1).max(60).default('Code2'),
  sortOrder: z.coerce.number().int().min(0).max(1000).default(0),
  isActive: z.boolean().default(true),
})

const projectSchema = z.object({
  title: z.string().trim().min(2).max(100),
  slug: z.string().trim().min(2).max(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  category: z.string().trim().min(2).max(60),
  description: z.string().trim().min(10).max(800),
  technologies: z.array(z.string().trim().min(1).max(60)).max(12),
  imageUrl: z.string().trim().max(2048).default(''),
  featured: z.boolean().default(false),
})

const contactSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254).refine(isNonDisposableEmail, 'Please use a non-disposable email address.'),
  phone: z.string().trim().max(40).default(''),
  company: z.string().trim().max(120).default(''),
  service: z.string().trim().min(2).max(100),
  message: z.string().trim().min(10).max(2000),
})

const slugify = (value) => value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const parseList = (value) => String(value || '').split(',').map((item) => item.trim()).filter(Boolean)

function parse(schema, req, res) {
  const result = schema.safeParse(req.body)
  if (!result.success) {
    res.status(400).json({
      error: 'Please check the submitted information.',
      details: result.error.issues.map(({ path, message }) => ({ field: path.join('.'), message })),
    })
    return null
  }
  return result.data
}

app.get('/api/health', (_req, res) => res.json({ status: 'ok' }))

app.get('/api/services', async (_req, res) => {
  const services = await prisma.service.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: 'asc' }, { title: 'asc' }],
  })
  res.json(services)
})

app.get('/api/projects', async (req, res) => {
  const where = req.query.category && req.query.category !== 'All'
    ? { category: String(req.query.category) }
    : {}
  const projects = await prisma.project.findMany({ where, orderBy: [{ featured: 'desc' }, { createdAt: 'desc' }] })
  res.json(projects)
})

app.post('/api/contact', contactLimiter, async (req, res) => {
  if (typeof req.body?.website === 'string' && req.body.website.trim()) {
    return res.status(201).json({ message: 'Thanks for reaching out. We will be in touch soon.' })
  }

  const data = parse(contactSchema, req, res)
  if (!data) return
  const inquiry = await prisma.inquiry.create({ data })
  const [notificationSent, confirmationSent] = await sendInquiryEmails(inquiry)
  res.status(201).json({
    id: inquiry.id,
    notificationSent,
    confirmationSent,
    message: confirmationSent
      ? 'Thanks for reaching out. We will be in touch soon.'
      : 'Your enquiry was received, but we could not send a confirmation email. We will be in touch soon.',
  })
})

app.post('/api/admin/login', loginLimiter, async (req, res) => {
  const schema = z.object({
    email: z.string().trim().email().max(254),
    password: z.string().min(1).max(200),
  })
  const data = parse(schema, req, res)
  if (!data) return
  const admin = await prisma.adminUser.findUnique({ where: { email: data.email.toLowerCase() } })
  if (!admin || !(await bcrypt.compare(data.password, admin.passwordHash))) {
    return res.status(401).json({ error: 'Email or password is incorrect.' })
  }
  issueAdminCookie(res, admin)
  return res.json({ id: admin.id, email: admin.email })
})

app.get('/api/admin/me', requireAdmin, async (req, res) => {
  const admin = await prisma.adminUser.findUnique({
    where: { id: req.admin.sub },
    select: { id: true, email: true },
  })
  if (!admin) {
    clearAdminCookie(res)
    return res.status(401).json({ error: 'Admin account no longer exists.' })
  }
  return res.json(admin)
})

app.post('/api/admin/logout', (_req, res) => {
  clearAdminCookie(res)
  res.status(204).end()
})

// Real estate integration endpoints — mounted before the global requireAdmin middleware
// because real estate admin routes use the CRM integration token (not admin cookie auth)
app.use('/api', realEstateRouter)

app.use('/api/admin', requireAdmin)

app.get('/api/admin/services', async (_req, res) => {
  res.json(await prisma.service.findMany({ orderBy: [{ sortOrder: 'asc' }, { title: 'asc' }] }))
})

app.post('/api/admin/services', async (req, res) => {
  const data = parse(serviceSchema, req, res)
  if (!data) return
  res.status(201).json(await prisma.service.create({ data }))
})

app.put('/api/admin/services/:id', async (req, res) => {
  const data = parse(serviceSchema, req, res)
  if (!data) return
  res.json(await prisma.service.update({ where: { id: req.params.id }, data }))
})

app.delete('/api/admin/services/:id', async (req, res) => {
  await prisma.service.delete({ where: { id: req.params.id } })
  res.status(204).end()
})

app.get('/api/admin/projects', async (_req, res) => {
  res.json(await prisma.project.findMany({ orderBy: { createdAt: 'desc' } }))
})

app.post('/api/admin/projects', async (req, res) => {
  const data = parse(projectSchema, req, res)
  if (!data) return
  res.status(201).json(await prisma.project.create({ data }))
})

app.put('/api/admin/projects/:id', async (req, res) => {
  const data = parse(projectSchema, req, res)
  if (!data) return
  res.json(await prisma.project.update({ where: { id: req.params.id }, data }))
})

app.delete('/api/admin/projects/:id', async (req, res) => {
  await prisma.project.delete({ where: { id: req.params.id } })
  res.status(204).end()
})

app.get('/api/admin/inquiries', async (_req, res) => {
  res.json(await prisma.inquiry.findMany({ orderBy: { createdAt: 'desc' } }))
})

app.patch('/api/admin/inquiries/:id', async (req, res) => {
  const result = z.object({ status: z.enum(['NEW', 'IN_PROGRESS', 'CLOSED']) }).safeParse(req.body)
  if (!result.success) {
    return res.status(400).json({ error: 'Choose a valid inquiry status.' })
  }
  res.json(await prisma.inquiry.update({ where: { id: req.params.id }, data: result.data }))
})

app.delete('/api/admin/inquiries/:id', async (req, res) => {
  await prisma.inquiry.delete({ where: { id: req.params.id } })
  res.status(204).end()
})

// Real estate integration endpoints (booking, notifications, properties, conversations)
// Note: already mounted above before the admin guard

app.use((req, res) => res.status(404).json({ error: `Route not found: ${req.method} ${req.path}` }))

app.use((error, _req, res, _next) => {
  console.error('API request failed:', error)
  if (error.code === 'P2002') return res.status(409).json({ error: 'That slug or email is already in use.' })
  if (error.code === 'P2025') return res.status(404).json({ error: 'The requested record was not found.' })
  if (error.message === 'Origin is not allowed by CORS.') return res.status(403).json({ error: error.message })
  return res.status(500).json({ error: 'Something went wrong. Please try again.' })
})

export { slugify, parseList }
export default app
