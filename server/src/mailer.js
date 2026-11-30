import nodemailer from 'nodemailer'

const defaultNotifyEmail = 'Shinecorex.admin@gmail.com'
const smtpTimeoutMs = 10_000
const emailLabels = ['notification', 'auto-reply']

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

function firstName(value) {
  const cleaned = removeVisitorLinks(value).replace(/\[link omitted\]/g, '').trim()
  return cleaned.split(/\s+/)[0] || 'there'
}

function removeVisitorLinks(value) {
  return String(value ?? '').replace(
    /\b[a-z][a-z0-9+.-]*:\/\/[^\s<>"']+|\bmailto:[^\s<>"']+|\bwww\.[^\s<>"']+|(?<!@)\b(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/[^\s<>"']*)?/gi,
    '[link omitted]',
  )
}

function truncateMessage(value, maxLength = 500) {
  const characters = Array.from(removeVisitorLinks(value))
  return characters.length > maxLength
    ? `${characters.slice(0, maxLength - 1).join('')}…`
    : characters.join('')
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
    subject: safeHeader(subject),
    text,
    html: `<div style="font-family:Arial,sans-serif;max-width:680px;margin:0 auto;color:#101a33"><h1 style="font-size:22px">New shinecoreX enquiry</h1><p style="color:#647087">A visitor submitted the website contact form.</p><table style="width:100%;border-collapse:collapse">${rows}</table></div>`,
  }
}

export function buildInquiryAutoReply(inquiry, { sender, recipient = defaultNotifyEmail }) {
  const visitorName = firstName(inquiry.name)
  const service = removeVisitorLinks(inquiry.service)
  const message = truncateMessage(inquiry.message)
  const companyEmail = safeHeader(recipient)
  const subject = safeHeader('We received your enquiry - shinecoreX')
  const text = [
    `Hello ${visitorName},`,
    '',
    'Thanks for reaching out to shinecoreX. We have received your enquiry.',
    'We usually reply within one business day.',
    '',
    `Service: ${service}`,
    'Your message:',
    message,
    '',
    `You can contact us at ${companyEmail}.`,
    '',
    'Regards,',
    'The shinecoreX team',
  ].join('\n')
  const htmlMessage = escapeHtml(message).replace(/\r\n|\r|\n/g, '<br>')

  return {
    from: { name: 'shinecoreX', address: safeHeader(sender) },
    to: safeHeader(inquiry.email),
    replyTo: companyEmail,
    subject,
    text,
    html: `<div style="margin:0;padding:24px 12px;background:#f4f7fb;font-family:Arial,sans-serif;color:#17233b"><table role="presentation" style="width:100%;max-width:600px;margin:0 auto;border-collapse:collapse;background:#ffffff;border:1px solid #e4eaf2;border-radius:10px"><tr><td style="padding:28px 26px"><div style="margin-bottom:20px;color:#1976d2;font-size:13px;font-weight:bold;letter-spacing:1px">shinecoreX</div><h1 style="margin:0 0 16px;font-size:23px;line-height:1.3;color:#17233b">Thanks, ${escapeHtml(visitorName)}.</h1><p style="margin:0 0 12px;font-size:15px;line-height:1.7">We received your enquiry and usually reply within one business day.</p><div style="margin:20px 0;padding:16px;border-left:3px solid #1976d2;background:#f5f9ff"><p style="margin:0 0 10px;font-size:14px;line-height:1.6"><strong>Service:</strong> ${escapeHtml(service)}</p><p style="margin:0 0 6px;font-size:14px;line-height:1.6"><strong>Your message:</strong></p><p style="margin:0;color:#43516b;font-size:14px;line-height:1.7">${htmlMessage}</p></div><p style="margin:0 0 18px;font-size:14px;line-height:1.7">You can contact us at <a href="mailto:${escapeHtml(companyEmail)}" style="color:#1976d2">${escapeHtml(companyEmail)}</a>.</p><p style="margin:0;font-size:14px;line-height:1.7">Regards,<br><strong>The shinecoreX team</strong></p></td></tr></table></div>`,
  }
}

function createGmailTransport() {
  const user = process.env.MAIL_USER?.trim()
  const password = process.env.MAIL_APP_PASSWORD?.replace(/\s/g, '')
  if (!user || !password) {
    console.warn('Enquiry emails skipped: MAIL_USER or MAIL_APP_PASSWORD is not configured.')
    return null
  }

  return {
    user,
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

export async function sendInquiryNotification(inquiry) {
  const mailer = createGmailTransport()
  if (!mailer) return false
  try {
    await mailer.transport.sendMail(buildInquiryNotification(inquiry, {
      sender: mailer.user,
      recipient: process.env.NOTIFY_EMAIL?.trim() || defaultNotifyEmail,
    }))
    console.info('Inquiry notification email sent.')
    return true
  } finally {
    mailer.transport.close()
  }
}

export async function sendInquiryAutoReply(inquiry) {
  const mailer = createGmailTransport()
  if (!mailer) return false
  try {
    await mailer.transport.sendMail(buildInquiryAutoReply(inquiry, {
      sender: mailer.user,
      recipient: process.env.NOTIFY_EMAIL?.trim() || defaultNotifyEmail,
    }))
    console.info('Inquiry auto-reply email sent.')
    return true
  } finally {
    mailer.transport.close()
  }
}

export async function sendInquiryEmails(
  inquiry,
  senders = [sendInquiryNotification, sendInquiryAutoReply],
) {
  const results = await Promise.allSettled(senders.map((send) => send(inquiry)))
  results.forEach((result, index) => {
    if (result.status === 'rejected') {
      const error = result.reason
      console.error(`Inquiry ${emailLabels[index] || 'notification'} email failed.`, {
        code: error?.code || 'UNKNOWN',
        command: error?.command || 'SMTP',
      })
    }
  })
  return results.map((result) => result.status === 'fulfilled' && result.value === true)
}
