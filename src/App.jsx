import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { contactSchema } from '../shared/contactForm.js'
import {
  ArrowDown, ArrowRight, ArrowUpRight, Blocks, Check, ChevronDown, CircleCheck, Code2, Globe2,
  Layers3, Menu, MessagesSquare, Moon, PanelsTopLeft, Send, ShieldCheck, Smartphone, Sparkles,
  Sun, Target, Workflow, X, ChartNoAxesCombined, Zap, LoaderCircle, Search,
} from 'lucide-react'
import { projects, services } from './content.js'

const serviceIcons = { Globe2, Blocks, Smartphone, Sparkles, PanelsTopLeft, ChartNoAxesCombined, MessagesSquare, Code2 }
const navItems = [['Home', '/'], ['About', '/about'], ['Services', '/services'], ['Portfolio', '/portfolio'], ['Contact', '/contact']]
const companyEmail = 'Shinecorex.admin@gmail.com'
const ceoName = 'SELVIN DEVADHASON M'

function useTheme() {
  const [theme, setTheme] = useState(() => localStorage.getItem('shinecorex-theme') || 'light')
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem('shinecorex-theme', theme)
  }, [theme])
  return [theme, () => setTheme((current) => current === 'light' ? 'dark' : 'light')]
}

function Brand({ compact = false }) {
  return <Link className={`brand${compact ? ' brand-compact' : ''}`} to="/" aria-label="shinecoreX home">
    <img src="/brand-logo.png" alt="shinecoreX" />
  </Link>
}

function Header({ theme, toggleTheme }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const location = useLocation()
  useEffect(() => setMenuOpen(false), [location.pathname])
  return <header className="site-header">
    <div className="header-inner wrap">
      <Brand />
      <nav className={`main-nav${menuOpen ? ' is-open' : ''}`} aria-label="Main navigation">
        {navItems.map(([label, path]) => <NavLink key={path} to={path} end={path === '/'}>{label}</NavLink>)}
      </nav>
      <div className="header-actions">
        <button className="theme-toggle icon-button" onClick={toggleTheme} aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}>
          {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
        </button>
        <Link className="button button-dark header-cta" to="/contact">Let's talk <ArrowUpRight size={16} /></Link>
        <button className="menu-toggle icon-button" onClick={() => setMenuOpen((open) => !open)} aria-expanded={menuOpen} aria-label={menuOpen ? 'Close menu' : 'Open menu'}>
          {menuOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>
    </div>
  </header>
}

function Footer() {
  return <footer className="site-footer">
    <div className="wrap">
      <div className="footer-main">
        <div className="footer-brand">
          <Brand />
          <p>Thoughtful technology for the next step forward.</p>
        </div>
        <div className="footer-links">
          <div><span className="footer-label">Explore</span>{navItems.slice(1).map(([name, path]) => <Link key={path} to={path}>{name}</Link>)}</div>
          <div><span className="footer-label">Get in touch</span><Link to="/contact">Start a project <ArrowUpRight size={14} /></Link><a href={`mailto:${companyEmail}`}>{companyEmail}</a></div>
        </div>
      </div>
      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} shinecoreX. Built for what’s next.</span>
        <span className="footer-status"><i /> Available for select projects</span>
      </div>
    </div>
  </footer>
}

function PageShell({ children }) {
  const [theme, toggleTheme] = useTheme()
  return <><Header theme={theme} toggleTheme={toggleTheme} />{children}<Footer /></>
}

function SectionHeading({ eyebrow, title, text, action }) {
  return <div className="section-heading">
    <div><span className="eyebrow">{eyebrow}</span><h2>{title}</h2>{text && <p>{text}</p>}</div>
    {action}
  </div>
}

function ServiceCards({ services, compact = false }) {
  if (!services.length) return <div className="data-note">Our service offering is being updated. Please check back soon.</div>
  return <div className={`service-grid${compact ? ' service-grid-compact' : ''}`}>
    {services.map((service, index) => {
      const Icon = serviceIcons[service.icon] || Code2
      return <article className="service-card reveal-item" key={service.id}>
        <div className="service-card-top"><span className="service-icon"><Icon size={20} strokeWidth={1.8} /></span><span className="card-index">0{index + 1}</span></div>
        <span className="service-category">{service.category}</span>
        <h3>{service.title}</h3>
        <p>{service.description}</p>
        {!compact && <ul>{service.features.map((feature) => <li key={feature}><Check size={14} />{feature}</li>)}</ul>}
        <Link className="card-link" to="/contact">Explore service <ArrowUpRight size={16} /></Link>
      </article>
    })}
  </div>
}

function ProjectCards({ projects, compact = false }) {
  if (!projects.length) return <div className="data-note">New work is on its way. Get in touch to talk about what’s next.</div>
  return <div className={`project-grid${compact ? ' project-grid-compact' : ''}`}>
    {projects.map((project, index) => <article className="project-card reveal-item" id={project.slug} key={project.id}>
      <Link to={`/portfolio#${project.slug}`} className={`project-image project-image-${index % 3}`} aria-label={`View ${project.title}`}>
        {project.imageUrl && <img src={project.imageUrl} alt="" loading="lazy" />}
        <span className="project-image-label">{project.category}</span><span className="project-open"><ArrowUpRight size={18} /></span>
      </Link>
      <div className="project-content">
        <div className="project-title-line"><h3>{project.title}</h3><span>{project.category}</span></div>
        <p>{project.description}</p>
      </div>
    </article>)}
  </div>
}

function Home() {
  const featured = projects.filter((project) => project.featured).slice(0, 3)
  const homeProjects = featured.length ? featured : projects.slice(0, 3)
  return <main>
    <section className="hero wrap">
      <div className="hero-copy">
        <div className="eyebrow eyebrow-pill"><span className="live-dot" /> Technology partner for ambitious teams</div>
        <h1>Building Digital Solutions That Move <span>Businesses Forward.</span></h1>
        <p>shinecoreX helps businesses grow through innovative technology, intelligent software, creative digital experiences, and scalable solutions.</p>
        <div className="hero-actions"><Link className="button button-blue" to="/services">Explore Our Services <ArrowRight size={17} /></Link><Link className="button button-quiet" to="/contact">Let's Talk About Your Project <ArrowUpRight size={16} /></Link></div>
        <div className="hero-proof"><div className="avatar-stack"><span>S</span><span>X</span><span>+</span></div><div><strong>Good work starts with a good conversation.</strong><span>Let’s find your next move.</span></div></div>
      </div>
      <div className="hero-art" aria-label="Abstract shinecoreX brand illustration">
        <div className="art-grid" />
        <div className="art-orbit orbit-one" /><div className="art-orbit orbit-two" />
        <div className="art-center"><img src="/brand-logo.png" alt="" /><span>Ideas into impact.</span></div>
        <div className="floating-note note-top"><span className="note-icon"><Zap size={16} /></span><span><b>Built to scale</b><small>Ready for what’s next</small></span></div>
        <div className="floating-note note-bottom"><span className="note-icon note-icon-green"><CircleCheck size={16} /></span><span><b>Made for people</b><small>Thoughtful by design</small></span></div>
        <span className="art-caption">01 / DIGITAL, MADE HUMAN</span>
      </div>
      <a className="scroll-cue" href="#intro"><ArrowDown size={15} /> Scroll to explore</a>
    </section>

    <section className="intro-section reveal" id="intro"><div className="wrap intro-grid">
      <span className="eyebrow">A better kind of technology partner</span>
      <div><h2>Big ideas deserve a team that can <span>make them real.</span></h2><p>We bring strategy, design, and engineering together to solve the problems that matter. Clear thinking, close collaboration, and dependable craft—at every step.</p><Link className="text-link" to="/about">Get to know shinecoreX <ArrowRight size={16} /></Link></div>
    </div></section>

    <section className="section wrap reveal">
      <SectionHeading eyebrow="What we do" title="The right expertise. Right when you need it." text="From the first sketch to the next stage of growth, we make technology work harder for your business." action={<Link className="text-link heading-link" to="/services">All services <ArrowRight size={16} /></Link>} />
      <ServiceCards services={services.slice(0, 6)} compact />
    </section>

    <section className="work-section reveal"><div className="wrap section">
      <SectionHeading eyebrow="Selected work" title="Real challenges. Thoughtful solutions." text="A selection of ideas we’ve helped turn into meaningful digital experiences." action={<Link className="text-link heading-link" to="/portfolio">Explore our work <ArrowRight size={16} /></Link>} />
      <ProjectCards projects={homeProjects} />
    </div></section>

    <section className="section wrap why-section reveal">
      <div className="why-heading"><span className="eyebrow">Why shinecoreX</span><h2>A partnership built around <span>your progress.</span></h2><p>No unnecessary complexity. Just experienced people, honest collaboration, and technology that earns its place.</p><Link className="button button-outline" to="/about">A little about us <ArrowRight size={16} /></Link></div>
      <div className="why-list">
        {[['01', 'People before platforms', 'We listen closely, then create solutions around the people who use them.'], ['02', 'Clarity at every step', 'Open communication and considered decisions keep your project moving forward.'], ['03', 'Built for the long run', 'We make thoughtful choices that help your product adapt as your business grows.'], ['04', 'One team, shared goals', 'Your success is the measure of our work. We show up as a real partner.']].map(([number, title, description]) => <article key={number}><span>{number}</span><div><h3>{title}</h3><p>{description}</p></div><ArrowUpRight size={17} /></article>)}
      </div>
    </section>

    <section className="approach-section reveal"><div className="wrap section">
      <SectionHeading eyebrow="How we work" title="Small steps. Meaningful momentum." text="A clear, collaborative process that gets you from a good question to a great outcome." />
      <div className="steps-grid">{[['01', 'Discover', 'We get to know your goals, users, and the opportunity ahead.', Search], ['02', 'Shape', 'Together, we turn the big picture into a focused plan.', Target], ['03', 'Create', 'Our design and engineering teams bring the right solution to life.', Workflow], ['04', 'Grow', 'We launch, learn, and keep improving as you move forward.', ArrowUpRight]].map(([n, title, desc, Icon]) => <article className="step-card" key={n}><div className="step-top"><span>{n}</span><Icon size={19} /></div><h3>{title}</h3><p>{desc}</p></article>)}</div>
    </div></section>

    <section className="cta-section wrap reveal"><div className="cta-inner"><div className="cta-mark"><img src="/brand-logo.png" alt="" /></div><div><span className="eyebrow">Your next chapter starts here</span><h2>Have something good in mind?</h2><p>Tell us what you’re working on. We’d love to hear about it.</p></div><Link className="button button-white" to="/contact">Let's talk <ArrowUpRight size={17} /></Link></div></section>
  </main>
}

function About() {
  return <main className="page-main">
    <section className="page-hero wrap reveal"><span className="eyebrow">A little about us</span><h1>Technology should make the <span>next step possible.</span></h1><p>We’re shinecoreX—a team of curious thinkers and thoughtful makers who help ambitious businesses turn opportunity into progress.</p><div className="page-hero-art"><div className="about-orb"><Layers3 size={48} /></div><span>Think clearly.<br />Build thoughtfully.<br /><b>Move forward.</b></span><i>shinecoreX / EST. FOR WHAT'S NEXT</i></div></section>
    <section className="section wrap split-section reveal"><div><span className="eyebrow">Who we are</span><h2>A team that cares about what happens <span>after launch.</span></h2></div><div className="long-copy"><p>Technology moves quickly. Good decisions, lasting partnerships, and products people genuinely enjoy using still take intention. That’s where we come in.</p><p>shinecoreX brings product strategy, thoughtful design, and reliable engineering together under one roof. We work alongside you to understand the real challenge, make a clear plan, and build something that creates lasting value.</p><p>We believe the best work feels less like a handoff and more like a team pulling in the same direction.</p><div className="ceo-card"><span className="ceo-avatar">SX</span><div><span className="eyebrow">Founder &amp; CEO</span><strong>{ceoName}</strong></div></div></div></section>
    <section className="values-section reveal"><div className="wrap section"><SectionHeading eyebrow="What guides us" title="Good work comes from good principles." text="The way we work matters as much as what we make." /><div className="values-grid">{[[Target, 'Purposeful', 'Every decision starts with the people and outcomes it needs to serve.'], [MessagesSquare, 'Collaborative', 'The best ideas get better when we bring the right people together.'], [ShieldCheck, 'Dependable', 'We do what we say, communicate openly, and take ownership of our work.'], [Sparkles, 'Curious', 'We stay open to better ways and keep learning as technology changes.']].map(([Icon, title, description], i) => <article className="value-card reveal-item" key={title}><span className="value-number">0{i + 1}</span><Icon size={23} /><h3>{title}</h3><p>{description}</p></article>)}</div></div></section>
    <section className="section wrap goals-section reveal"><div className="goal-visual"><span className="eyebrow">Our north star</span><div className="goal-ring"><div><img src="/brand-logo.png" alt="shinecoreX" /></div></div><span className="goal-tag">Progress, together.</span></div><div className="mission-copy"><span className="eyebrow">Our mission</span><h2>Make technology a genuine advantage for every business we work with.</h2><p>We’re here to connect ambitious ideas with the right people, thoughtful design, and dependable technology—so that good businesses can do even better things.</p><div className="vision-block"><span className="eyebrow">Our vision</span><p>A future where every ambitious team can use technology to create meaningful, lasting progress.</p></div><div className="goals-block"><span className="eyebrow">Our goals</span><ul><li><Check size={15} />Make useful, human-centered technology more accessible.</li><li><Check size={15} />Build lasting partnerships grounded in trust and clarity.</li><li><Check size={15} />Help our clients grow with confidence and purpose.</li></ul></div><Link className="text-link" to="/contact">Let’s build something meaningful <ArrowRight size={16} /></Link></div></section>
  </main>
}

function ServicesPage() {
  return <main className="page-main"><section className="page-hero page-hero-short wrap reveal"><span className="eyebrow">What we bring to the table</span><h1>Technology that works <span>for your business.</span></h1><p>Thoughtful expertise across strategy, design, and engineering—brought together around the outcomes you care about.</p></section>
    <section className="section wrap services-page-grid reveal"><ServiceCards services={services} /></section>
    <section className="services-note wrap reveal"><div><span className="eyebrow">Not sure where to start?</span><h2>Tell us where you want to go.</h2><p>We’ll help you find the right first step—even if you’re still figuring it out.</p></div><Link className="button button-dark" to="/contact">Talk to our team <ArrowUpRight size={17} /></Link></section>
  </main>
}

function Portfolio() {
  const location = useLocation()
  const navigate = useNavigate()
  const [selected, setSelected] = useState(null)
  const categories = useMemo(() => ['All', ...new Set(projects.map((project) => project.category))], [projects])
  const [filter, setFilter] = useState('All')
  const filtered = filter === 'All' ? projects : projects.filter((project) => project.category === filter)
  useEffect(() => {
    const slug = location.hash.slice(1)
    setSelected(projects.find((project) => project.slug === slug) || null)
  }, [location.hash, projects])
  useEffect(() => {
    if (!selected) return undefined
    function closeOnEscape(event) {
      if (event.key === 'Escape') navigate('/portfolio', { replace: true })
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [selected, navigate])
  function closeProject() { navigate('/portfolio', { replace: true }) }
  return <main className="page-main"><section className="page-hero page-hero-short wrap reveal"><span className="eyebrow">A few things we’ve made</span><h1>Good ideas, made <span>real.</span></h1><p>Every project starts with a real challenge and a team that cares about getting it right.</p></section>
    <section className="section wrap portfolio-section reveal"><div className="filter-row" aria-label="Filter projects">{categories.map((category) => <button key={category} className={`filter-chip${filter === category ? ' active' : ''}`} onClick={() => setFilter(category)}>{category}</button>)}</div><ProjectCards projects={filtered} /></section>
    {selected && <div className="project-dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) closeProject() }}><section className="project-dialog" role="dialog" aria-modal="true" aria-labelledby="project-dialog-title"><button className="icon-button project-dialog-close" onClick={closeProject} aria-label="Close project details"><X size={20} /></button>{selected.imageUrl && <img className="project-dialog-image" src={selected.imageUrl} alt="" />}<div className="project-dialog-content"><span className="eyebrow">{selected.category} / Selected work</span><h2 id="project-dialog-title">{selected.title}</h2><p>{selected.description}</p><span className="dialog-label">Technology</span><div className="tag-row">{selected.technologies.map((technology) => <span className="tag" key={technology}>{technology}</span>)}</div><Link className="button button-blue" to="/contact">Discuss a similar project <ArrowUpRight size={16} /></Link></div></section></div>}
  </main>
}

function Contact({ services }) {
  const [form, setForm] = useState({ name: '', email: '', phone: '', company: '', service: '', message: '', website: '' })
  const [status, setStatus] = useState({ loading: false, error: '', success: '' })
  const [errors, setErrors] = useState({})
  const submissionInProgress = useRef(false)
  function update(event) {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
    setStatus((current) => current.error || current.success
      ? { ...current, error: '', success: '' }
      : current)
    if (Object.hasOwn(contactSchema.shape, name) && errors[name]) {
      const result = contactSchema.shape[name].safeParse(value)
      setErrors((current) => {
        const next = { ...current }
        if (result.success) delete next[name]
        else next[name] = result.error.issues[0].message
        return next
      })
    }
  }
  function validateField(event) {
    const { name, value } = event.target
    if (!Object.hasOwn(contactSchema.shape, name)) return
    const result = contactSchema.shape[name].safeParse(value)
    setErrors((current) => {
      const next = { ...current }
      if (result.success) delete next[name]
      else next[name] = result.error.issues[0].message
      return next
    })
  }
  async function submit(event) {
    event.preventDefault()
    if (submissionInProgress.current) return
    const result = contactSchema.safeParse(form)
    if (!result.success) {
      const nextErrors = {}
      result.error.issues.forEach(({ path, message }) => {
        const field = path[0]
        if (typeof field === 'string' && !nextErrors[field]) nextErrors[field] = message
      })
      setStatus({ loading: false, error: '', success: '' })
      setErrors(nextErrors)
      document.getElementById(Object.keys(nextErrors)[0])?.focus()
      return
    }
    if (form.website.trim()) {
      setStatus({ loading: false, error: 'Your enquiry could not be prepared. Please email us directly instead.', success: '' })
      return
    }
    setErrors({})
    submissionInProgress.current = true
    setStatus({ loading: true, error: '', success: '' })
    try {
      const body = [
        `Name: ${result.data.name}`,
        `Email: ${result.data.email}`,
        `Phone: ${result.data.phone || 'Not provided'}`,
        `Company: ${result.data.company || 'Not provided'}`,
        `Service: ${result.data.service}`,
        '',
        result.data.message,
      ].join('\n')
      const query = new URLSearchParams({
        subject: `Website enquiry: ${result.data.service}`,
        body,
      })
      await new Promise((resolve) => window.requestAnimationFrame(resolve))
      window.location.href = `mailto:${companyEmail}?${query.toString()}`
      setStatus({
        loading: false,
        error: '',
        success: 'Your email app should open with a draft. Send it there to complete your enquiry; this website cannot confirm delivery.',
      })
    } catch {
      setStatus({ loading: false, error: `Your enquiry was not sent. Please email ${companyEmail} directly.`, success: '' })
    } finally {
      submissionInProgress.current = false
    }
  }
  return <main className="page-main contact-page"><section className="page-hero page-hero-short wrap reveal"><span className="eyebrow">Let’s make a good thing happen</span><h1>Start with a <span>conversation.</span></h1><p>Tell us a little about what you have in mind. We’ll get back to you as soon as we can.</p></section>
    <section className="wrap contact-layout reveal"><aside className="contact-aside"><span className="eyebrow">Say hello</span><h2>Good work starts with listening.</h2><p>Have a question, a challenge, or an idea you’d like to explore? We’re all ears.</p><a className="contact-email" href={`mailto:${companyEmail}`}>{companyEmail} <ArrowUpRight size={16} /></a><div className="contact-promise"><span><ShieldCheck size={17} /></span><div><b>Your details stay private.</b><small>This site doesn’t store them. They’re added to an email draft you choose to send.</small></div></div></aside>
      <form className="contact-form" onSubmit={submit} noValidate>
        <div className="form-heading"><span className="eyebrow">Project enquiry</span><h2>Tell us a little more</h2></div>
        <div className="honeypot-field" aria-hidden="true"><label htmlFor="website">Leave this field empty</label><input id="website" name="website" value={form.website} onChange={update} tabIndex="-1" autoComplete="off" /></div>
        <div className="form-grid">
          <label htmlFor="name">Your name<input id="name" name="name" value={form.name} onChange={update} onBlur={validateField} placeholder="Jane Smith" autoComplete="name" maxLength="100" required aria-required="true" aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? 'name-error' : undefined} />{errors.name && <span className="field-error" id="name-error">{errors.name}</span>}</label>
          <label htmlFor="email">Email address<input id="email" name="email" type="email" value={form.email} onChange={update} onBlur={validateField} placeholder="jane@company.com" autoComplete="email" maxLength="254" required aria-required="true" aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? 'email-error' : undefined} />{errors.email && <span className="field-error" id="email-error">{errors.email}</span>}</label>
          <label htmlFor="phone">Phone <span className="optional">(optional)</span><input id="phone" name="phone" type="tel" value={form.phone} onChange={update} onBlur={validateField} placeholder="+1 (555) 000-0000" maxLength="40" autoComplete="tel" aria-invalid={Boolean(errors.phone)} aria-describedby={errors.phone ? 'phone-error' : undefined} />{errors.phone && <span className="field-error" id="phone-error">{errors.phone}</span>}</label>
          <label htmlFor="company">Company <span className="optional">(optional)</span><input id="company" name="company" value={form.company} onChange={update} onBlur={validateField} placeholder="Your company" maxLength="120" autoComplete="organization" aria-invalid={Boolean(errors.company)} aria-describedby={errors.company ? 'company-error' : undefined} />{errors.company && <span className="field-error" id="company-error">{errors.company}</span>}</label>
          <label className="field-full" htmlFor="service">What can we help with?<span className="select-wrap"><select id="service" name="service" value={form.service} onChange={update} onBlur={validateField} required aria-required="true" aria-invalid={Boolean(errors.service)} aria-describedby={errors.service ? 'service-error' : undefined}><option value="" disabled>Select a service</option>{services.map((service) => <option key={service.id}>{service.title}</option>)}<option>Something else</option></select><ChevronDown size={16} /></span>{errors.service && <span className="field-error" id="service-error">{errors.service}</span>}</label>
          <label className="field-full" htmlFor="message">A little about your project<textarea id="message" name="message" value={form.message} onChange={update} onBlur={validateField} placeholder="What are you hoping to build or improve?" maxLength="2000" rows="5" required aria-required="true" aria-invalid={Boolean(errors.message)} aria-describedby={errors.message ? 'message-error' : 'message-hint'} />{errors.message ? <span className="field-error" id="message-error">{errors.message}</span> : <span className="field-hint" id="message-hint">{form.message.length}/2000 characters</span>}</label>
        </div>
        <div className="form-status" aria-live="polite" aria-atomic="true">{status.error && <p className="form-message form-error" role="alert">{status.error}</p>}{status.success && <p className="form-message form-success" role="status"><CircleCheck size={17} />{status.success}</p>}</div>
        <div className="form-submit"><button className="button button-blue" type="submit" disabled={status.loading || Boolean(status.success)}>{status.loading ? <>Preparing email <LoaderCircle className="spin" size={16} /></> : status.success ? <>Draft prepared <CircleCheck size={16} /></> : <>Prepare email <Send size={16} /></>}</button><span>You’ll need to send the draft from your email app.</span></div>
      </form>
    </section></main>
}

function AdminUnavailable() {
  return <main className="admin-login-page"><div className="admin-login-card"><Brand /><span className="eyebrow">Static website</span><h1>Workspace unavailable.</h1><p>This website is deployed without an application server, database, or content-management workspace.</p><Link className="button button-blue" to="/">View the website <ArrowUpRight size={16} /></Link><Link className="admin-back-link" to="/">← Back to shinecoreX</Link></div></main>
}

export default function App() {
  const location = useLocation()
  useEffect(() => {
    const root = document.documentElement
    root.classList.add('motion-ready')
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      document.querySelectorAll('.reveal, .reveal-item').forEach((element) => element.classList.add('is-visible'))
      return undefined
    }

    const elements = document.querySelectorAll('.reveal, .reveal-item')
    if (!('IntersectionObserver' in window)) {
      elements.forEach((element) => element.classList.add('is-visible'))
      return undefined
    }

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible')
          observer.unobserve(entry.target)
        }
      })
    }, { threshold: 0.12, rootMargin: '0px 0px -36px 0px' })
    elements.forEach((element) => observer.observe(element))
    return () => observer.disconnect()
  }, [location.pathname, services.length, projects.length])
  useEffect(() => {
    if (location.hash) requestAnimationFrame(() => document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'smooth' }))
    else window.scrollTo({ top: 0, behavior: 'instant' })
  }, [location.pathname, location.hash, projects])
  const adminPath = location.pathname.startsWith('/admin')
  if (adminPath) return <Routes><Route path="/admin/*" element={<AdminUnavailable />} /></Routes>
  return <PageShell><Routes>
    <Route path="/" element={<Home />} />
    <Route path="/about" element={<About />} />
    <Route path="/services" element={<ServicesPage />} />
    <Route path="/portfolio" element={<Portfolio />} />
    <Route path="/contact" element={<Contact services={services} />} />
    <Route path="*" element={<main className="not-found"><span className="eyebrow">404 / Not found</span><h1>This page took a wrong turn.</h1><Link className="button button-blue" to="/">Back home <ArrowRight size={16} /></Link></main>} />
  </Routes></PageShell>
}
