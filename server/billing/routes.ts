import { Hono } from 'hono'
import { z } from 'zod'
import { requireAuth } from '../middleware/auth'
import { rateLimit } from '../middleware/rateLimit'
import {
  type PlanId, type BillingCycle, SERVER_PLANS,
  billingAmountCents, applyPromo,
} from './plans'
import {
  activateSubscription, cancelSubscription, reactivateSubscription,
  findActiveSubscription, recordPayment, listPayments, describePayment,
} from './subscriptions'
import { stripe, STRIPE_MOCK_MODE } from './stripe'
import {
  createOrder as paypalCreateOrder, captureOrder as paypalCaptureOrder,
  PAYPAL_MOCK_MODE, PAYPAL_CLIENT_ID,
} from './paypal'

const router = new Hono()

const TAX_RATE = 0.19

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

/* ─── GET /api/billing/subscription ──────────────────────────────────────── */
router.get('/subscription', requireAuth, (c) => {
  const sub = findActiveSubscription(c.get('userId'))
  return c.json({ subscription: sub })
})

/* ─── GET /api/billing/payments ──────────────────────────────────────────── */
router.get('/payments', requireAuth, (c) => {
  const payments = listPayments(c.get('userId'), 100)
  return c.json({ payments })
})

/* ─── POST /api/billing/quote ────────────────────────────────────────────── */
const QuoteSchema = z.object({
  planId:    z.enum(['plus', 'pro']),
  cycle:     z.enum(['monthly', 'yearly']),
  promoCode: z.string().max(40).optional(),
  currency:  z.enum(['eur', 'usd', 'chf', 'gbp']).optional().default('eur'),
})

router.post('/quote', requireAuth, async (c) => {
  const body = await c.req.json().catch(() => null)
  const parsed = QuoteSchema.safeParse(body)
  if (!parsed.success) return c.json({ error: 'Eingaben ungültig' }, 400)

  const { planId, cycle, promoCode, currency } = parsed.data
  const subtotal = billingAmountCents(planId as PlanId, cycle as BillingCycle)
  const promo = promoCode ? applyPromo(subtotal, promoCode) : { discountCents: 0, valid: false }
  const net = Math.max(0, subtotal - promo.discountCents)
  const tax = Math.round(net * TAX_RATE)
  const total = net + tax

  return c.json({
    plan: { id: planId, name: SERVER_PLANS[planId as PlanId].name },
    cycle,
    currency,
    subtotalCents: subtotal,
    discountCents: promo.discountCents,
    promoCode:     promo.valid ? promoCode!.toUpperCase() : null,
    promoValid:    promo.valid,
    netCents:      net,
    taxRate:       TAX_RATE,
    taxCents:      tax,
    totalCents:    total,
  })
})

/* ─── POST /api/billing/checkout/create ─────────────────────────────────── */
/**
 * Creates a payment intent / checkout context.
 * - In real Stripe mode: creates a Stripe Customer + PaymentIntent and returns
 *   the client_secret for use with Stripe Elements.
 * - In mock mode: returns a deterministic mock client_secret + intent id.
 */
const CheckoutSchema = z.object({
  planId: z.enum(['plus', 'pro']),
  cycle:  z.enum(['monthly', 'yearly']),
  promoCode: z.string().max(40).optional(),
  currency: z.enum(['eur', 'usd', 'chf', 'gbp']).optional().default('eur'),
})

router.post('/checkout/create',
  requireAuth,
  rateLimit({ name: 'checkout', max: 20, windowS: 60 }),
  async (c) => {
    const body = await c.req.json().catch(() => null)
    const parsed = CheckoutSchema.safeParse(body)
    if (!parsed.success) return c.json({ error: 'Eingaben ungültig' }, 400)

    const userId = c.get('userId')
    const email  = c.get('userEmail')
    const { planId, cycle, promoCode, currency } = parsed.data

    // Compute totals server-side (never trust client)
    const subtotal = billingAmountCents(planId as PlanId, cycle as BillingCycle)
    const promo = promoCode ? applyPromo(subtotal, promoCode) : { discountCents: 0, valid: false }
    const net = Math.max(0, subtotal - promo.discountCents)
    const tax = Math.round(net * TAX_RATE)
    const total = net + tax

    if (STRIPE_MOCK_MODE) {
      // Mock: client_secret is opaque — frontend uses it as an idempotency token
      const intentId = `pi_mock_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
      const clientSecret = `${intentId}_secret_${Math.random().toString(36).slice(2, 12)}`
      return c.json({
        provider: 'mock',
        clientSecret,
        intentId,
        amountCents: total,
        currency,
        plan: { id: planId, name: SERVER_PLANS[planId as PlanId].name },
        cycle,
        breakdown: {
          subtotalCents: subtotal,
          discountCents: promo.discountCents,
          netCents:      net,
          taxCents:      tax,
          totalCents:    total,
        },
        promoValid: promo.valid,
      })
    }

    // Real Stripe path
    if (!stripe) return c.json({ error: 'Stripe not configured' }, 500)

    const customer = await stripe.customers.create({
      email,
      metadata: { tp_user_id: userId },
    })

    const intent = await stripe.paymentIntents.create({
      amount:   total,
      currency,
      customer: customer.id,
      description: describePayment(planId as PlanId, cycle as BillingCycle),
      automatic_payment_methods: { enabled: true },
      metadata: {
        tp_user_id: userId,
        tp_plan: planId,
        tp_cycle: cycle,
      },
    })

    return c.json({
      provider:     'stripe',
      clientSecret: intent.client_secret,
      intentId:     intent.id,
      amountCents:  total,
      currency,
      plan: { id: planId, name: SERVER_PLANS[planId as PlanId].name },
      cycle,
      breakdown: {
        subtotalCents: subtotal,
        discountCents: promo.discountCents,
        netCents:      net,
        taxCents:      tax,
        totalCents:    total,
      },
      promoValid: promo.valid,
      customerId: customer.id,
    })
  }
)

/* ─── POST /api/billing/checkout/confirm ─────────────────────────────────── */
/**
 * In mock mode the frontend calls this after a fake "card form" submission.
 * In real Stripe mode the confirmation happens on the client via Stripe.js;
 * this endpoint then verifies the intent status via the API and persists the
 * subscription. (Webhooks would be more robust in production.)
 */
const ConfirmSchema = z.object({
  intentId: z.string().min(8),
  planId:   z.enum(['plus', 'pro']),
  cycle:    z.enum(['monthly', 'yearly']),
  /** Mock-only: the simulated card brand + last4 to record */
  mockCard: z.object({
    brand: z.string(),
    last4: z.string().length(4),
    method: z.enum(['card', 'apple_pay', 'google_pay']).default('card'),
  }).optional(),
})

router.post('/checkout/confirm', requireAuth, async (c) => {
  const body = await c.req.json().catch(() => null)
  const parsed = ConfirmSchema.safeParse(body)
  if (!parsed.success) return c.json({ error: 'Eingaben ungültig' }, 400)

  const userId = c.get('userId')
  const { intentId, planId, cycle, mockCard } = parsed.data

  let provider: 'stripe' | 'mock' = 'mock'
  let last4: string | null = mockCard?.last4 ?? null
  let method: string = mockCard?.method ?? 'card'
  let amountCents = billingAmountCents(planId as PlanId, cycle as BillingCycle)
  const TAX_RATE_LOCAL = 0.19
  amountCents = amountCents + Math.round(amountCents * TAX_RATE_LOCAL)

  // In real Stripe mode, verify the intent has succeeded
  if (!STRIPE_MOCK_MODE && stripe) {
    try {
      const intent = await stripe.paymentIntents.retrieve(intentId)
      if (intent.status !== 'succeeded') {
        return c.json({ error: `Zahlung nicht erfolgreich: ${intent.status}` }, 402)
      }
      provider = 'stripe'
      amountCents = intent.amount
      // Best effort: extract card info from payment method
      if (typeof intent.payment_method === 'string') {
        const pm = await stripe.paymentMethods.retrieve(intent.payment_method)
        last4  = pm.card?.last4 ?? null
        method = pm.type
      }
    } catch (err) {
      if (process.env.NODE_ENV !== 'production') console.error('[stripe verify]', err)
      return c.json({ error: 'Zahlung konnte nicht verifiziert werden' }, 502)
    }
  } else if (!intentId.startsWith('pi_mock_')) {
    return c.json({ error: 'Ungültige Intent-ID' }, 400)
  }

  // Persist
  const sub = activateSubscription({
    userId,
    planId: planId as PlanId,
    cycle:  cycle as BillingCycle,
    provider,
    providerSubscriptionId: intentId,
  })

  const payment = recordPayment({
    userId,
    subscriptionId: sub.id,
    provider,
    providerPiId: intentId,
    amountCents,
    currency: 'eur',
    status: 'succeeded',
    method,
    last4,
    description: describePayment(planId as PlanId, cycle as BillingCycle),
  })

  return c.json({ subscription: sub, payment })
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
    const body = await c.req.json().catch(() => null)
    const parsed = PaypalCreateSchema.safeParse(body)
    if (!parsed.success) return c.json({ error: 'Eingaben ungültig' }, 400)

    const userId = c.get('userId')
    const { planId, cycle, promoCode } = parsed.data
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
  const body = await c.req.json().catch(() => null)
  const parsed = PaypalCaptureSchema.safeParse(body)
  if (!parsed.success) return c.json({ error: 'Eingaben ungültig' }, 400)

  const userId = c.get('userId')
  const { orderId, planId, cycle } = parsed.data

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
