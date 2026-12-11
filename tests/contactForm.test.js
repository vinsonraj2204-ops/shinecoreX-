import test from 'node:test'
import assert from 'node:assert/strict'
import { contactSchema } from '../shared/contactForm.js'

const validEnquiry = {
  name: 'Jane Smith',
  email: 'jane@example.com',
  service: 'Web Development',
  message: 'I would like to discuss a new website.',
}

test('contact form accepts required fields and defaults optional fields', () => {
  const result = contactSchema.safeParse(validEnquiry)

  assert.equal(result.success, true)
  assert.equal(result.data.phone, '')
  assert.equal(result.data.company, '')
})

test('contact form rejects missing required fields and invalid email addresses', () => {
  const missingFields = contactSchema.safeParse({ ...validEnquiry, name: '', service: '', message: '' })
  const invalidEmail = contactSchema.safeParse({ ...validEnquiry, email: 'not-an-email' })

  assert.equal(missingFields.success, false)
  assert.equal(invalidEmail.success, false)
})
