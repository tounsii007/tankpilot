import Stripe from 'stripe'

export const STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY ?? ''
export const STRIPE_WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET ?? ''
export const STRIPE_MOCK_MODE = !STRIPE_SECRET_KEY

/**
 * apiVersion is intentionally not pinned here so the installed @stripe/stripe-node
 * dictates the default. To pin in production, pass e.g. apiVersion: '2024-09-30.acacia'
 * (cast to satisfy Stripe.LatestApiVersion) after verifying the SDK supports it.
 */
export const stripe: Stripe | null = STRIPE_SECRET_KEY
  ? new Stripe(STRIPE_SECRET_KEY)
  : null
