/*
 * Public billing config endpoint: exposes Stripe/PayPal mode + publishable
 * credentials the SPA needs to bootstrap its payment widgets.
 */

import { Hono } from 'hono'
import { STRIPE_MOCK_MODE } from '../stripe'
import { PAYPAL_MOCK_MODE, PAYPAL_CLIENT_ID } from '../paypal'

const router = new Hono()

/* ─── GET /api/billing/config ────────────────────────────────────────────── */
router.get('/config', (c) => {
  return c.json({
    stripe: {
      enabled: true,
      mock: STRIPE_MOCK_MODE,
      publishableKey: process.env.VITE_STRIPE_PUBLISHABLE_KEY ?? null,
    },
    paypal: {
      enabled: true,
      mock: PAYPAL_MOCK_MODE,
      // Smart Buttons SDK needs a client id. Use "sb" (sandbox) when none set.
      clientId: PAYPAL_CLIENT_ID || 'sb',
    },
  })
})

export default router
