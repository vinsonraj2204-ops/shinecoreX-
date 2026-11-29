import jwt from 'jsonwebtoken'

export const authCookieName = 'shinecorex_admin'
const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/',
  maxAge: 8 * 60 * 60 * 1000,
}

export function issueAdminCookie(res, admin) {
  const token = jwt.sign({ sub: admin.id, email: admin.email }, process.env.JWT_SECRET, {
    expiresIn: '8h',
  })
  res.cookie(authCookieName, token, cookieOptions)
}

export function clearAdminCookie(res) {
  res.clearCookie(authCookieName, { ...cookieOptions, maxAge: undefined })
}

export function requireAdmin(req, res, next) {
  const token = req.cookies[authCookieName]
  if (!token) return res.status(401).json({ error: 'Authentication required.' })

  try {
    req.admin = jwt.verify(token, process.env.JWT_SECRET)
    return next()
  } catch {
    clearAdminCookie(res)
    return res.status(401).json({ error: 'Your session has expired. Please sign in again.' })
  }
}
