import type { Context, Next } from 'hono'

interface Entry {
  count:    number
  resetAt:  number
}

interface Options {
  /** Identifier function — defaults to client IP. */
  keyFn?:   (c: Context) => string
  /** Max number of requests per window. */
  max:      number
  /** Window length in seconds. */
  windowS:  number
  /** Name for the limiter (used in error messages + headers). */
  name?:    string
}

const buckets = new Map<string, Entry>()

/** Lightweight in-memory rate limiter (replace with Redis in production). */
export function rateLimit(opts: Options) {
  const name = opts.name ?? 'rate'
  return async (c: Context, next: Next) => {
    // Skip rate limiting in test env so integration tests can drive the API freely
    if (process.env.NODE_ENV === 'test') return next()

    const ip = c.req.header('x-forwarded-for')?.split(',')[0]?.trim()
      ?? c.req.header('x-real-ip')
      ?? 'unknown'
    const key = `${name}:${opts.keyFn?.(c) ?? ip}`
    const now = Date.now()

    let entry = buckets.get(key)
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + opts.windowS * 1000 }
      buckets.set(key, entry)
    }
    entry.count++

    const remaining = Math.max(0, opts.max - entry.count)
    c.header('X-RateLimit-Limit', String(opts.max))
    c.header('X-RateLimit-Remaining', String(remaining))
    c.header('X-RateLimit-Reset', String(Math.ceil(entry.resetAt / 1000)))

    if (entry.count > opts.max) {
      const retryAfter = Math.ceil((entry.resetAt - now) / 1000)
      c.header('Retry-After', String(retryAfter))
      return c.json({ error: 'Too many requests. Bitte später erneut versuchen.', retryAfter }, 429)
    }

    await next()
  }
}

/** Garbage-collect stale buckets every minute. */
setInterval(() => {
  const now = Date.now()
  for (const [k, v] of buckets) {
    if (v.resetAt <= now) buckets.delete(k)
  }
}, 60_000).unref()
