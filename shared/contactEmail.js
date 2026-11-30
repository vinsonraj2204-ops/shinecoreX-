const disposableDomains = new Set([
  '10minutemail.com',
  'dispostable.com',
  'getnada.com',
  'guerrillamail.com',
  'mailinator.com',
  'temp-mail.org',
  'tempmail.com',
  'yopmail.com',
])

export function isNonDisposableEmail(value) {
  const email = String(value ?? '').trim().toLowerCase()
  const atIndex = email.lastIndexOf('@')
  if (atIndex <= 0 || atIndex === email.length - 1) return true

  const domain = email.slice(atIndex + 1)
  return ![...disposableDomains].some((blocked) => domain === blocked || domain.endsWith(`.${blocked}`))
}
