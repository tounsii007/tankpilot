import type { Context, Next } from 'hono'
import { randomBytes } from 'node:crypto'

/**
 * Adds a unique request id to every response (helpful for tracing errors).
 * Echoes back a client-provided X-Request-Id if present.
 */
export async function requestId(c: Context, next: Next) {
  const incoming = c.req.header('x-request-id')
  const id = incoming && /^[A-Za-z0-9_-]{4,64}$/.test(incoming)
    ? incoming
    : randomBytes(8).toString('base64url')
  c.set('requestId', id)
  c.header('X-Request-Id', id)
  await next()
}
