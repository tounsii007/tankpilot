import { Hono } from 'hono'
import { serve } from '@hono/node-server'
import { cors } from 'hono/cors'
import { logger } from 'hono/logger'
import { secureHeaders } from 'hono/secure-headers'

import './db'  // initialize schema
import './billing/db'  // initialize billing schema
import authRoutes    from './auth/routes'
import billingRoutes from './billing/routes'

const PORT = Number(process.env.PORT ?? 3001)

const app = new Hono()

app.use('*', logger())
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

app.get('/api/health', (c) => c.json({ ok: true, ts: Date.now() }))

app.route('/api/auth',    authRoutes)
app.route('/api/billing', billingRoutes)

app.notFound((c) => c.json({ error: 'Not found' }, 404))

app.onError((err, c) => {
  // Avoid leaking internals in prod
  if (process.env.NODE_ENV !== 'production') {
    console.error('[server error]', err)
  }
  return c.json({ error: 'Server error' }, 500)
})

console.log(`▲ TankPilot API listening on http://localhost:${PORT}`)
serve({ fetch: app.fetch, port: PORT })
