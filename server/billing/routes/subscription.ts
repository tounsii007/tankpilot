/*
 * Subscription lifecycle endpoints — fetching the active subscription and
 * cancelling/reactivating it. Activation lives in checkout/PayPal flows.
 */

import { Hono } from 'hono'
import { requireAuth } from '../../middleware/auth'
import {
  cancelSubscription, reactivateSubscription, findActiveSubscription,
} from '../subscriptions'

const router = new Hono()

/* ─── GET /api/billing/subscription ──────────────────────────────────────── */
router.get('/subscription', requireAuth, (c) => {
  const sub = findActiveSubscription(c.get('userId'))
  return c.json({ subscription: sub })
})

/* ─── POST /api/billing/subscription/cancel ──────────────────────────────── */
router.post('/subscription/cancel', requireAuth, (c) => {
  const sub = cancelSubscription(c.get('userId'))
  return c.json({ subscription: sub })
})

/* ─── POST /api/billing/subscription/reactivate ──────────────────────────── */
router.post('/subscription/reactivate', requireAuth, (c) => {
  const sub = reactivateSubscription(c.get('userId'))
  return c.json({ subscription: sub })
})

export default router
