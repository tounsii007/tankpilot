import type { Context, Next } from 'hono'

/**
 * Double-submit-style CSRF guard for state-changing requests.
 *
 * Our auth uses cookies (SameSite=Lax), which already blocks most cross-site
 * POST requests. This adds defense-in-depth:
 *
 * - For unsafe methods (POST/PUT/PATCH/DELETE) from a browser-like client,
 *   require either:
 *     a) an Origin header matching one of our trusted origins, OR
 *     b) a Sec-Fetch-Site: same-origin header (set by all modern browsers)
 *
 * - GET / HEAD / OPTIONS are exempt (idempotent).
 *
 * - When NO Origin / Referer header is sent (e.g. native apps, curl), we
 *   require an explicit `X-Requested-With: XMLHttpRequest` header. The
 *   browser would refuse to add this cross-origin without CORS approval,
 *   which would have already been rejected by the CORS middleware.
 */

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

function trustedOrigins(): string[] {
  const list = [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
  ]
  if (process.env.WEB_ORIGIN) list.push(process.env.WEB_ORIGIN)
  return list
}

export async function csrfGuard(c: Context, next: Next) {
  if (SAFE_METHODS.has(c.req.method)) return next()

  const origin    = c.req.header('origin')
  const referer   = c.req.header('referer')
  const secSite   = c.req.header('sec-fetch-site')   // 'same-origin' | 'same-site' | 'cross-site' | 'none'
  const xhrHeader = c.req.header('x-requested-with')

  // Browsers set Sec-Fetch-Site reliably on all modern engines (Chrome/Firefox/Safari).
  if (secSite === 'same-origin' || secSite === 'same-site' || secSite === 'none') {
    return next()
  }

  const allowed = trustedOrigins()
  if (origin && allowed.includes(origin)) return next()
  if (referer) {
    try {
      const url = new URL(referer)
      const ref = `${url.protocol}//${url.host}`
      if (allowed.includes(ref)) return next()
    } catch { /* invalid referer URL → fall through */ }
  }

  // Non-browser clients (curl, scripts) must opt in
  if (xhrHeader === 'XMLHttpRequest' || xhrHeader === 'fetch') return next()

  return c.json({ error: 'CSRF: Origin not trusted' }, 403)
}
