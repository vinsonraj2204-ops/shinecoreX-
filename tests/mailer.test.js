import test from 'node:test'
import assert from 'node:assert/strict'
import {
  buildInquiryAutoReply,
  buildInquiryNotification,
  sendInquiryEmails,
  sendInquiryNotification,
} from '../server/src/mailer.js'
import { isNonDisposableEmail } from '../shared/contactEmail.js'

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
  assert.equal(mail.subject, 'New Website Enquiry – shinecoreX')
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
  const previousRecipient = process.env.NOTIFY_EMAIL
  const previousWarn = console.warn
  delete process.env.MAIL_USER
  delete process.env.MAIL_APP_PASSWORD
  delete process.env.NOTIFY_EMAIL
  console.warn = () => {}

  try {
    assert.equal(await sendInquiryNotification(inquiry), false)
  } finally {
    if (previousUser === undefined) delete process.env.MAIL_USER
    else process.env.MAIL_USER = previousUser
    if (previousPassword === undefined) delete process.env.MAIL_APP_PASSWORD
    else process.env.MAIL_APP_PASSWORD = previousPassword
    if (previousRecipient === undefined) delete process.env.NOTIFY_EMAIL
    else process.env.NOTIFY_EMAIL = previousRecipient
    console.warn = previousWarn
  }
})

test('auto-reply targets the visitor and safely summarizes their enquiry', () => {
  const mail = buildInquiryAutoReply({
    ...inquiry,
    name: '<svg/onload=alert(1)> Visitor\r\nBcc: attacker@example.com',
    email: 'visitor@example.com\r\nBcc: attacker@example.com',
    service: '<img src=x onerror=alert(1)>',
    message: `See https://attacker.example/path and www.example.net docs.example.org/page ${'x'.repeat(700)}`,
  }, {
    sender: 'sender@gmail.com\r\nBcc: attacker@example.com',
    recipient: 'Shinecorex.admin@gmail.com\r\nBcc: attacker@example.com',
  })

  assert.equal(mail.from.name, 'shinecoreX')
  assert.equal(mail.to, 'visitor@example.com Bcc: attacker@example.com')
  assert.equal(mail.replyTo, 'Shinecorex.admin@gmail.com Bcc: attacker@example.com')
  assert.doesNotMatch(mail.from.address, /[\r\n]/)
  assert.doesNotMatch(mail.replyTo, /[\r\n]/)
  assert.doesNotMatch(mail.subject, /[\r\n]/)
  assert.equal(mail.subject, 'We received your enquiry - shinecoreX')
  assert.match(mail.text, /^Hello <svg\/onload/m)
  assert.match(mail.html, /&lt;svg\/onload=alert\(1\)&gt;/)
  assert.match(mail.html, /&lt;img src=x onerror=alert\(1\)&gt;/)
  assert.doesNotMatch(mail.html, /<svg|<img src=x/)
  assert.doesNotMatch(mail.text, /https?:\/\/|www\.|docs\.example\.org/i)
  const echoedMessage = mail.text.split('Your message:\n')[1].split('\n\nYou can')[0]
  assert.ok(Array.from(echoedMessage).length <= 500)
  assert.match(mail.html, /within one business day/)
  assert.match(mail.html, /Shinecorex\.admin@gmail\.com/)
})

test('one email failure does not prevent the other send from completing', async () => {
  const sent = []
  const previousError = console.error
  console.error = () => {}

  try {
    const results = await sendInquiryEmails(inquiry, [
      async () => {
        sent.push('notification')
        throw Object.assign(new Error('SMTP failure'), { code: 'EAUTH' })
      },
      async () => {
        sent.push('auto-reply')
        return true
      },
    ])

    assert.deepEqual(sent, ['notification', 'auto-reply'])
    assert.deepEqual(results, [false, true])
  } finally {
    console.error = previousError
  }
})

test('customer email failure does not prevent the admin notification attempt', async () => {
  const sent = []
  const previousError = console.error
  console.error = () => {}

  try {
    const results = await sendInquiryEmails(inquiry, [
      async () => {
        sent.push('notification')
        return true
      },
      async () => {
        sent.push('auto-reply')
        throw Object.assign(new Error('SMTP failure'), { code: 'ETIMEDOUT' })
      },
    ])

    assert.deepEqual(sent, ['notification', 'auto-reply'])
    assert.deepEqual(results, [true, false])
  } finally {
    console.error = previousError
  }
})

test('contact email validation identifies common disposable domains', () => {
  assert.equal(isNonDisposableEmail('person@mailinator.com'), false)
  assert.equal(isNonDisposableEmail('person@sub.yopmail.com'), false)
  assert.equal(isNonDisposableEmail('person@example.com'), true)
})
