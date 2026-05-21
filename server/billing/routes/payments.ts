/*
 * Read-only access to the authenticated user's payment history (capped to
 * the most recent 100 entries to keep the response light).
 */

import { Hono } from 'hono'
import { requireAuth } from '../../middleware/auth'
import { listPayments } from '../subscriptions'

const router = new Hono()

/* ─── GET /api/billing/payments ──────────────────────────────────────────── */
router.get('/payments', requireAuth, (c) => {
  const payments = listPayments(c.get('userId'), 100)
  return c.json({ payments })
})

export default router
