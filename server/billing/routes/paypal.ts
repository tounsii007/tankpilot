/*
 * PayPal-backed checkout flow: order creation and capture. Capture also
 * activates the subscription and records the payment so the persistence
 * shape matches the Stripe path.
 */

import { Hono } from 'hono'
import { z } from 'zod'
import { requireAuth } from '../../middleware/auth'
import { rateLimit } from '../../middleware/rateLimit'
import { parseBody } from '../../middleware/validate'
import {
  type PlanId, type BillingCycle,
  billingAmountCents, applyPromo,
} from '../plans'
import {
  activateSubscription, recordPayment, describePayment,
} from '../subscriptions'
import {
  createOrder as paypalCreateOrder, captureOrder as paypalCaptureOrder,
  PAYPAL_MOCK_MODE,
} from '../paypal'
import { TAX_RATE } from './_shared'

const router = new Hono()

/* ─── PayPal: POST /api/billing/paypal/create-order ──────────────────────── */
const PaypalCreateSchema = z.object({
  planId:    z.enum(['plus', 'pro']),
  cycle:     z.enum(['monthly', 'yearly']),
  promoCode: z.string().max(40).optional(),
})

router.post('/paypal/create-order',
  requireAuth,
  rateLimit({ name: 'paypal-create', max: 20, windowS: 60 }),
  async (c) => {
    const v = await parseBody(c, PaypalCreateSchema)
    if (!v.ok) return v.response

    const userId = c.get('userId')
    const { planId, cycle, promoCode } = v.data
    const subtotal = billingAmountCents(planId as PlanId, cycle as BillingCycle)
    const promo = promoCode ? applyPromo(subtotal, promoCode) : { discountCents: 0, valid: false }
    const net = Math.max(0, subtotal - promo.discountCents)
    const tax = Math.round(net * TAX_RATE)
    const total = net + tax

    try {
      const order = await paypalCreateOrder({
        userId,
        amountCents: total,
        currency: 'EUR',
        description: describePayment(planId as PlanId, cycle as BillingCycle),
      })
      return c.json({
        orderId: order.id,
        amountCents: total,
        breakdown: { subtotalCents: subtotal, discountCents: promo.discountCents, netCents: net, taxCents: tax, totalCents: total },
        mock: PAYPAL_MOCK_MODE,
      })
    } catch (err) {
      if (process.env.NODE_ENV !== 'production') console.error('[paypal create]', err)
      return c.json({ error: 'PayPal-Bestellung fehlgeschlagen' }, 502)
    }
  }
)

/* ─── PayPal: POST /api/billing/paypal/capture-order ─────────────────────── */
const PaypalCaptureSchema = z.object({
  orderId: z.string().min(1),
  planId:  z.enum(['plus', 'pro']),
  cycle:   z.enum(['monthly', 'yearly']),
})

router.post('/paypal/capture-order', requireAuth, async (c) => {
  const v = await parseBody(c, PaypalCaptureSchema)
  if (!v.ok) return v.response

  const userId = c.get('userId')
  const { orderId, planId, cycle } = v.data

  let captured
  try {
    captured = await paypalCaptureOrder(orderId)
  } catch (err) {
    if (process.env.NODE_ENV !== 'production') console.error('[paypal capture]', err)
    return c.json({ error: 'PayPal-Capture fehlgeschlagen' }, 502)
  }

  if (captured.status !== 'COMPLETED') {
    return c.json({ error: `PayPal status: ${captured.status}` }, 402)
  }

  // Recompute server-side authoritative amount in case mock returned 0
  let amountCents = captured.amountCents
  if (amountCents === 0) {
    const net = billingAmountCents(planId as PlanId, cycle as BillingCycle)
    amountCents = net + Math.round(net * TAX_RATE)
  }

  const sub = activateSubscription({
    userId, planId: planId as PlanId, cycle: cycle as BillingCycle,
    provider: 'paypal', providerSubscriptionId: orderId,
  })

  const payment = recordPayment({
    userId,
    subscriptionId: sub.id,
    provider: 'paypal',
    providerPiId: orderId,
    amountCents,
    currency: captured.currency.toLowerCase(),
    status: 'succeeded',
    method: 'paypal',
    last4: null,
    description: describePayment(planId as PlanId, cycle as BillingCycle),
  })

  return c.json({ subscription: sub, payment, payerEmail: captured.payerEmail })
})

export default router
