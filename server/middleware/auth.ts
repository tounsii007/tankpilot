import type { Context, Next } from 'hono'
import { getCookie } from 'hono/cookie'
import { verifyAccessToken } from '../auth/jwt'

declare module 'hono' {
  interface ContextVariableMap {
    userId: string
    userEmail: string
    sessionId?: string
  }
}

export async function requireAuth(c: Context, next: Next) {
  const token = getCookie(c, 'tp_access') ?? extractBearer(c.req.header('authorization'))
  if (!token) return c.json({ error: 'Nicht angemeldet' }, 401)

  const claims = await verifyAccessToken(token)
  if (!claims) return c.json({ error: 'Session ungültig oder abgelaufen' }, 401)

  c.set('userId', claims.userId)
  c.set('userEmail', claims.email)

  const sid = getCookie(c, 'tp_sid')
  if (sid) c.set('sessionId', sid)

  await next()
}

function extractBearer(h?: string): string | null {
  if (!h) return null
  const m = /^Bearer\s+(.+)$/i.exec(h)
  return m ? m[1] : null
}
