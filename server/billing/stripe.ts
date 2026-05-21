import Stripe from 'stripe'

export const STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY ?? ''
export const STRIPE_WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET ?? ''
export const STRIPE_MOCK_MODE = !STRIPE_SECRET_KEY

export const stripe: Stripe | null = STRIPE_SECRET_KEY
  ? new Stripe(STRIPE_SECRET_KEY, { apiVersion: '2024-09-30.acacia' as Stripe.LatestApiVersion })
  : null
