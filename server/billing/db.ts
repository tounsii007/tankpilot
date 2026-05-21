import { db } from '../db'

/**
 * Subscription / billing tables. Designed to mirror Stripe's data model so
 * the same Hono routes can talk to either Stripe (when STRIPE_SECRET_KEY is set)
 * or our mock provider for local development.
 */
db.exec(`
  CREATE TABLE IF NOT EXISTS subscriptions (
    id              TEXT PRIMARY KEY,
    user_id         TEXT NOT NULL,
    plan_id         TEXT NOT NULL,                  -- 'free' | 'plus' | 'pro'
    cycle           TEXT NOT NULL,                  -- 'monthly' | 'yearly'
    status          TEXT NOT NULL,                  -- 'active' | 'cancelled' | 'past_due' | 'incomplete'
    provider        TEXT NOT NULL,                  -- 'stripe' | 'paypal' | 'mock'
    provider_sub_id TEXT,                           -- Stripe sub_xxx / PayPal sub id
    provider_customer_id TEXT,                      -- Stripe cus_xxx
    current_period_start INTEGER NOT NULL,
    current_period_end   INTEGER NOT NULL,
    cancelled_at    INTEGER,
    trial_ends_at   INTEGER,
    created_at      INTEGER NOT NULL,
    updated_at      INTEGER NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_subs_user ON subscriptions(user_id);
  CREATE INDEX IF NOT EXISTS idx_subs_status ON subscriptions(status);

  CREATE TABLE IF NOT EXISTS payments (
    id              TEXT PRIMARY KEY,
    user_id         TEXT NOT NULL,
    subscription_id TEXT,
    provider        TEXT NOT NULL,                  -- 'stripe' | 'paypal' | 'mock'
    provider_pi_id  TEXT,                           -- Stripe payment_intent id
    amount_cents    INTEGER NOT NULL,
    currency        TEXT NOT NULL,                  -- 'eur' | 'usd' | …
    status          TEXT NOT NULL,                  -- 'succeeded' | 'failed' | 'refunded' | 'pending'
    method          TEXT,                           -- 'card' | 'apple_pay' | 'google_pay' | 'paypal' | 'sepa'
    last4           TEXT,                           -- card last 4 digits
    description     TEXT,
    receipt_url     TEXT,
    failure_reason  TEXT,
    created_at      INTEGER NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (subscription_id) REFERENCES subscriptions(id) ON DELETE SET NULL
  );

  CREATE INDEX IF NOT EXISTS idx_payments_user ON payments(user_id);
  CREATE INDEX IF NOT EXISTS idx_payments_created ON payments(created_at DESC);
`)

export interface SubscriptionRow {
  id: string
  user_id: string
  plan_id: 'free' | 'plus' | 'pro'
  cycle: 'monthly' | 'yearly'
  status: 'active' | 'cancelled' | 'past_due' | 'incomplete'
  provider: 'stripe' | 'paypal' | 'mock'
  provider_sub_id: string | null
  provider_customer_id: string | null
  current_period_start: number
  current_period_end: number
  cancelled_at: number | null
  trial_ends_at: number | null
  created_at: number
  updated_at: number
}

export interface PaymentRow {
  id: string
  user_id: string
  subscription_id: string | null
  provider: 'stripe' | 'paypal' | 'mock'
  provider_pi_id: string | null
  amount_cents: number
  currency: string
  status: 'succeeded' | 'failed' | 'refunded' | 'pending'
  method: string | null
  last4: string | null
  description: string | null
  receipt_url: string | null
  failure_reason: string | null
  created_at: number
}
