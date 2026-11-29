import 'dotenv/config'
import bcrypt from 'bcryptjs'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

const services = [
  {
    title: 'Web Development',
    slug: 'web-development',
    category: 'Engineering',
    description: 'Fast, accessible websites and web applications built around the way your business works.',
    features: ['Web applications', 'E-commerce', 'CMS & integrations'],
    icon: 'Globe2',
    sortOrder: 1,
  },
  {
    title: 'Software Development',
    slug: 'software-development',
    category: 'Engineering',
    description: 'Purpose-built software that turns complex operations into simple, dependable workflows.',
    features: ['Custom platforms', 'API development', 'Cloud-native systems'],
    icon: 'Blocks',
    sortOrder: 2,
  },
  {
    title: 'Mobile Apps',
    slug: 'mobile-apps',
    category: 'Engineering',
    description: 'Thoughtful iOS and Android experiences that keep your customers connected on the move.',
    features: ['iOS & Android', 'Cross-platform apps', 'App modernization'],
    icon: 'Smartphone',
    sortOrder: 3,
  },
  {
    title: 'AI & Automation',
    slug: 'ai-automation',
    category: 'Intelligence',
    description: 'Practical AI and smart automation that give your team more room to do meaningful work.',
    features: ['Workflow automation', 'AI integrations', 'Data intelligence'],
    icon: 'Sparkles',
    sortOrder: 4,
  },
  {
    title: 'UI/UX Design',
    slug: 'ui-ux-design',
    category: 'Experience',
    description: 'Clear, considered digital experiences shaped by real user needs and business goals.',
    features: ['Product strategy', 'Interface design', 'Prototyping & research'],
    icon: 'PanelsTopLeft',
    sortOrder: 5,
  },
  {
    title: 'Digital Marketing',
    slug: 'digital-marketing',
    category: 'Growth',
    description: 'A focused digital presence that builds meaningful connections and sustainable growth.',
    features: ['SEO & content', 'Growth campaigns', 'Performance insights'],
    icon: 'ChartNoAxesCombined',
    sortOrder: 6,
  },
  {
    title: 'IT Consulting',
    slug: 'it-consulting',
    category: 'Strategy',
    description: 'Straightforward technology advice to help you make confident, future-ready decisions.',
    features: ['Technology roadmaps', 'Cloud consulting', 'Security & audits'],
    icon: 'MessagesSquare',
    sortOrder: 7,
  },
]

const projects = [
  {
    title: 'Northstar Commerce',
    slug: 'northstar-commerce',
    category: 'E-commerce',
    description: 'A considered online storefront that makes discovering and buying better for everyone.',
    technologies: ['React', 'Node.js', 'PostgreSQL'],
    imageUrl: 'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=1200&q=85',
    featured: true,
  },
  {
    title: 'Clarity Health',
    slug: 'clarity-health',
    category: 'Healthcare',
    description: 'A patient-first digital platform that brings appointments, care teams, and records together.',
    technologies: ['React', 'Express', 'Prisma'],
    imageUrl: 'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?auto=format&fit=crop&w=1200&q=85',
    featured: true,
  },
  {
    title: 'Evergreen Finance',
    slug: 'evergreen-finance',
    category: 'Fintech',
    description: 'A calmer way for growing businesses to see cash flow, plan ahead, and make better decisions.',
    technologies: ['TypeScript', 'Node.js', 'PostgreSQL'],
    imageUrl: 'https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=1200&q=85',
    featured: true,
  },
]

async function seed() {
  if (process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.length < 12) {
    throw new Error('ADMIN_PASSWORD must be at least 12 characters long.')
  }

  for (const service of services) {
    await prisma.service.upsert({
      where: { slug: service.slug },
      update: service,
      create: service,
    })
  }

  for (const project of projects) {
    await prisma.project.upsert({
      where: { slug: project.slug },
      update: project,
      create: project,
    })
  }

  if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
    const passwordHash = await bcrypt.hash(process.env.ADMIN_PASSWORD, 12)
    await prisma.adminUser.upsert({
      where: { email: process.env.ADMIN_EMAIL.toLowerCase() },
      update: { passwordHash },
      create: { email: process.env.ADMIN_EMAIL.toLowerCase(), passwordHash },
    })
  } else {
    console.warn('Admin account was not seeded. Set ADMIN_EMAIL and ADMIN_PASSWORD to enable admin login.')
  }
}

seed()
  .catch((error) => {
    console.error('Database seed failed:', error)
    process.exitCode = 1
  })
  .finally(async () => prisma.$disconnect())
