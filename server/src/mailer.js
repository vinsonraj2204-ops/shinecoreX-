import nodemailer from 'nodemailer'

const defaultNotifyEmail = 'Shinecorex.admin@gmail.com'
const smtpTimeoutMs = 10_000

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function safeHeader(value) {
  return String(value ?? '')
    .replace(/[\r\n]+/g, ' ')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .trim()
}

function submittedTime(value) {
  return new Date(value).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Kolkata',
  })
}

export function buildInquiryNotification(inquiry, { sender, recipient = defaultNotifyEmail }) {
  const fields = {
    name: inquiry.name,
    email: inquiry.email,
    phone: inquiry.phone || 'Not provided',
    company: inquiry.company || 'Not provided',
    service: inquiry.service,
    message: inquiry.message,
    submittedAt: submittedTime(inquiry.createdAt),
    id: inquiry.id,
  }
  const subject = `New enquiry from ${safeHeader(fields.name)} - ${safeHeader(fields.service)}`
  const text = [
    'New shinecoreX website enquiry',
    '',
    `Name: ${fields.name}`,
    `Email: ${fields.email}`,
    `Phone: ${fields.phone}`,
    `Company: ${fields.company}`,
    `Service: ${fields.service}`,
    `Message: ${fields.message}`,
    `Submitted (Asia/Kolkata): ${fields.submittedAt}`,
    `Inquiry ID: ${fields.id}`,
  ].join('\n')
  const rows = [
    ['Name', fields.name],
    ['Email', fields.email],
    ['Phone', fields.phone],
    ['Company', fields.company],
    ['Service', fields.service],
    ['Message', fields.message],
    ['Submitted (Asia/Kolkata)', fields.submittedAt],
    ['Inquiry ID', fields.id],
  ].map(([label, value]) => `<tr><th align="left" style="padding:10px;border-bottom:1px solid #e5eaf1;color:#647087">${escapeHtml(label)}</th><td style="padding:10px;border-bottom:1px solid #e5eaf1;color:#101a33">${escapeHtml(value).replace(/\r\n|\r|\n/g, '<br>')}</td></tr>`).join('')

  return {
    from: { name: 'shinecoreX Website', address: safeHeader(sender) },
    to: safeHeader(recipient),
    replyTo: safeHeader(fields.email),
    subject,
    text,
    html: `<div style="font-family:Arial,sans-serif;max-width:680px;margin:0 auto;color:#101a33"><h1 style="font-size:22px">New shinecoreX enquiry</h1><p style="color:#647087">A visitor submitted the website contact form.</p><table style="width:100%;border-collapse:collapse">${rows}</table></div>`,
  }
}

export async function sendInquiryNotification(inquiry) {
  const user = process.env.MAIL_USER?.trim()
  const password = process.env.MAIL_APP_PASSWORD?.replace(/\s/g, '')
  if (!user || !password) {
    console.warn('Inquiry notification skipped: MAIL_USER or MAIL_APP_PASSWORD is not configured.')
    return false
  }

  const transport = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: { user, pass: password },
    connectionTimeout: smtpTimeoutMs,
    greetingTimeout: smtpTimeoutMs,
    socketTimeout: smtpTimeoutMs,
  })

  try {
    await transport.sendMail(buildInquiryNotification(inquiry, {
      sender: user,
      recipient: process.env.NOTIFY_EMAIL?.trim() || defaultNotifyEmail,
    }))
    console.info('Inquiry notification email sent.')
    return true
  } finally {
    transport.close()
  }
}
