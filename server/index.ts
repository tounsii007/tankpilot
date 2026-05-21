import { Hono } from 'hono'
import { serve } from '@hono/node-server'
import { cors } from 'hono/cors'
import { secureHeaders } from 'hono/secure-headers'

import './db'                // initialize schema
import './user/db'           // initialize user/profile/vehicles
import './billing/db'        // initialize billing schema
import './refuels/db'        // initialize refuels
import './notifications/db'  // initialize notifications + alerts
import authRoutes    from './auth/routes'
import billingRoutes from './billing/routes'
import userRoutes    from './user/routes'
import refuelRoutes  from './refuels/routes'
import notifRoutes   from './notifications/routes'
import healthRoutes  from './routes/health'
import geoRoutes     from './geo/routes'
import { requestId } from './middleware/requestId'
import { httpLogger } from './middleware/httpLogger'
import { csrfGuard } from './middleware/csrf'
import { logger } from './logger'

const PORT = Number(process.env.PORT ?? 3001)

const app = new Hono()

app.use('*', requestId)
app.use('*', httpLogger)
app.use('*', secureHeaders())

// Strict CORS: only allow same-origin + dev Vite
app.use('/api/*', cors({
  origin: (origin) => {
    if (!origin) return ''
    const allowed = [
      'http://localhost:5173',
      'http://127.0.0.1:5173',
    ]
    if (process.env.WEB_ORIGIN) allowed.push(process.env.WEB_ORIGIN)
    return allowed.includes(origin) ? origin : ''
  },
  credentials: true,
  allowHeaders: ['Content-Type', 'Authorization'],
  allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
}))

app.route('/api/health', healthRoutes)

// Static-serve avatar uploads (content-addressed → immutable, long cache)
app.get('/uploads/avatars/:filename', async (c) => {
  const { loadAvatar } = await import('./user/avatar')
  const filename = c.req.param('filename')
  if (!filename) return c.json({ error: 'Filename required' }, 400)

  const file = loadAvatar(filename)
  if (!file) return c.json({ error: 'Not found' }, 404)

  const inm = c.req.header('if-none-match')
  if (inm === file.etag) {
    c.header('ETag', file.etag)
    return c.body(null, 304)
  }

  c.header('Content-Type', file.mime)
  c.header('Cache-Control', 'public, max-age=2592000, immutable')
  c.header('ETag', file.etag)
  // Hono accepts ArrayBuffer; Buffer is a subclass so a manual array-buffer view is the cleanest cast
  return c.body(new Uint8Array(file.bytes).buffer as ArrayBuffer)
})

// CSRF guard on all /api/* (except OAuth callback which is invoked by Google
// directly and uses a one-shot state token instead)
app.use('/api/auth/*', async (c, next) => {
  if (c.req.path === '/api/auth/google' || c.req.path === '/api/auth/google/callback' || c.req.path === '/api/auth/google/mock') {
    return next()
  }
  return csrfGuard(c, next)
})
app.use('/api/billing/*',       csrfGuard)
app.use('/api/user/*',          csrfGuard)
app.use('/api/refuels/*',       csrfGuard)
app.use('/api/notifications/*', csrfGuard)

app.route('/api/auth',          authRoutes)
app.route('/api/billing',       billingRoutes)
app.route('/api/user',          userRoutes)
app.route('/api/refuels',       refuelRoutes)
app.route('/api/notifications', notifRoutes)
// /api/geo is intentionally NOT behind csrfGuard: it's read-only (GET) and the
// rate limiter is already in place. CSRF guard requires the Sec-Fetch-Site
// header which our public widgets do send via fetch, so this is fine.
app.route('/api/geo',           geoRoutes)

app.notFound((c) => c.json({ error: 'Not found' }, 404))

app.onError((err, c) => {
  const requestId = ((c as unknown as { get: (k: string) => string | undefined }).get('requestId')) ?? '-'
  logger.error({ err, requestId, path: new URL(c.req.url).pathname }, 'unhandled server error')
  return c.json({ error: 'Server error' }, 500)
})

logger.info({ port: PORT }, 'TankPilot API listening')
serve({ fetch: app.fetch, port: PORT })
