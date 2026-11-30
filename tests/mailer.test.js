import test from 'node:test'
import assert from 'node:assert/strict'
import { buildInquiryNotification, sendInquiryNotification } from '../server/src/mailer.js'

const inquiry = {
  id: 'inq-123',
  name: 'Alex <script>alert("x")</script>\r\nBcc: other@example.com',
  email: 'alex@example.com',
  phone: '+1 555 0100',
  company: 'Example & Co.',
  service: 'Web Development',
  message: 'First line\n<img src=x onerror=alert(1)>',
  createdAt: new Date('2026-11-30T10:00:00.000Z'),
}

test('notification contains escaped values, safe headers, and India-local submission time', () => {
  const mail = buildInquiryNotification(inquiry, {
    sender: 'sender@gmail.com',
    recipient: 'Shinecorex.admin@gmail.com',
  })

  assert.equal(mail.to, 'Shinecorex.admin@gmail.com')
  assert.equal(mail.replyTo, 'alex@example.com')
  assert.doesNotMatch(mail.subject, /[\r\n]/)
  assert.match(mail.subject, /^New enquiry from Alex <script>alert\("x"\)<\/script> Bcc: other@example\.com - Web Development$/)
  assert.match(mail.text, /Inquiry ID: inq-123/)
  assert.match(mail.text, /Submitted \(Asia\/Kolkata\):/)
  assert.match(mail.html, /Alex &lt;script&gt;alert\(&quot;x&quot;\)&lt;\/script&gt;/)
  assert.match(mail.html, /&lt;img src=x onerror=alert\(1\)&gt;/)
  assert.match(mail.html, /Example &amp; Co\./)
  assert.doesNotMatch(mail.html, /<script>|<img src=x/)
})

test('missing SMTP environment values skip notification without throwing', async () => {
  const previousUser = process.env.MAIL_USER
  const previousPassword = process.env.MAIL_APP_PASSWORD
  const previousWarn = console.warn
  delete process.env.MAIL_USER
  delete process.env.MAIL_APP_PASSWORD
  console.warn = () => {}

  try {
    assert.equal(await sendInquiryNotification(inquiry), false)
  } finally {
    if (previousUser === undefined) delete process.env.MAIL_USER
    else process.env.MAIL_USER = previousUser
    if (previousPassword === undefined) delete process.env.MAIL_APP_PASSWORD
    else process.env.MAIL_APP_PASSWORD = previousPassword
    console.warn = previousWarn
  }
})
