import { db, type UserRow } from '../db'
import { randomToken } from '../auth/hash'
import {
  type PlanId, type BillingCycle, type ServerPlan, SERVER_PLANS,
  billingAmountCents, periodEndAt,
} from './plans'
import type { SubscriptionRow, PaymentRow } from './db'

export interface SubscriptionDto {
  id: string
  planId: PlanId
  cycle: BillingCycle
  status: 'active' | 'cancelled' | 'past_due' | 'incomplete'
  provider: 'stripe' | 'paypal' | 'mock'
  currentPeriodStart: number
  currentPeriodEnd:   number
  cancelledAt:        number | null
  trialEndsAt:        number | null
}

export interface PaymentDto {
  id: string
  amountCents: number
  currency: string
  status: 'succeeded' | 'failed' | 'refunded' | 'pending'
  method: string | null
  last4: string | null
  description: string | null
  createdAt: number
}

function subRow(row: SubscriptionRow): SubscriptionDto {
  return {
    id: row.id,
    planId: row.plan_id,
    cycle:  row.cycle,
    status: row.status,
    provider: row.provider,
    currentPeriodStart: row.current_period_start,
    currentPeriodEnd:   row.current_period_end,
    cancelledAt:        row.cancelled_at,
    trialEndsAt:        row.trial_ends_at,
  }
}

function paymentRow(row: PaymentRow): PaymentDto {
  return {
    id: row.id,
    amountCents: row.amount_cents,
    currency:    row.currency,
    status:      row.status,
    method:      row.method,
    last4:       row.last4,
    description: row.description,
    createdAt:   row.created_at,
  }
}

/* ─── Queries ────────────────────────────────────────────────────────────── */
export function findActiveSubscription(userId: string): SubscriptionDto | null {
  const row = db.prepare(`
    SELECT * FROM subscriptions
    WHERE user_id = ? AND status IN ('active', 'cancelled', 'past_due')
    ORDER BY created_at DESC LIMIT 1
  `).get(userId)
  return row ? subRow(row as unknown as SubscriptionRow) : null
}

export function listPayments(userId: string, limit = 50): PaymentDto[] {
  const rows = db.prepare(`
    SELECT * FROM payments WHERE user_id = ? ORDER BY created_at DESC LIMIT ?
  `).all(userId, limit) as unknown as PaymentRow[]
  return rows.map(paymentRow)
}

/* ─── Mutations ──────────────────────────────────────────────────────────── */
export interface ActivateSubscriptionInput {
  userId: string
  planId: PlanId
  cycle: BillingCycle
  provider: 'stripe' | 'paypal' | 'mock'
  providerSubscriptionId?: string | null
  providerCustomerId?: string | null
}

/** Replace any existing active subscription with a new one. */
export function activateSubscription(input: ActivateSubscriptionInput): SubscriptionDto {
  const now = Date.now()
  const end = periodEndAt(now, input.cycle)

  // Mark older subs as superseded
  db.prepare(`
    UPDATE subscriptions
    SET status = 'cancelled', cancelled_at = ?, updated_at = ?
    WHERE user_id = ? AND status = 'active'
  `).run(now, now, input.userId)

  const id = randomToken(16)
  db.prepare(`
    INSERT INTO subscriptions
      (id, user_id, plan_id, cycle, status, provider, provider_sub_id, provider_customer_id,
       current_period_start, current_period_end, created_at, updated_at)
    VALUES (?, ?, ?, ?, 'active', ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id, input.userId, input.planId, input.cycle, input.provider,
    input.providerSubscriptionId ?? null, input.providerCustomerId ?? null,
    now, end, now, now,
  )

  const row = db.prepare(`SELECT * FROM subscriptions WHERE id = ?`).get(id) as unknown as SubscriptionRow
  return subRow(row)
}

export function cancelSubscription(userId: string): SubscriptionDto | null {
  const sub = findActiveSubscription(userId)
  if (!sub) return null
  db.prepare(`UPDATE subscriptions SET cancelled_at = ?, updated_at = ? WHERE id = ?`)
    .run(Date.now(), Date.now(), sub.id)
  const row = db.prepare(`SELECT * FROM subscriptions WHERE id = ?`).get(sub.id) as unknown as SubscriptionRow
  return subRow(row)
}

export function reactivateSubscription(userId: string): SubscriptionDto | null {
  const sub = findActiveSubscription(userId)
  if (!sub) return null
  db.prepare(`UPDATE subscriptions SET cancelled_at = NULL, updated_at = ? WHERE id = ?`)
    .run(Date.now(), sub.id)
  const row = db.prepare(`SELECT * FROM subscriptions WHERE id = ?`).get(sub.id) as unknown as SubscriptionRow
  return subRow(row)
}

export function recordPayment(input: {
  userId: string
  subscriptionId: string | null
  provider: 'stripe' | 'paypal' | 'mock'
  providerPiId?: string | null
  amountCents: number
  currency: string
  status: 'succeeded' | 'failed' | 'refunded' | 'pending'
  method: string | null
  last4: string | null
  description: string | null
  failureReason?: string | null
}): PaymentDto {
  const id = randomToken(16)
  db.prepare(`
    INSERT INTO payments
      (id, user_id, subscription_id, provider, provider_pi_id, amount_cents, currency,
       status, method, last4, description, receipt_url, failure_reason, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)
  `).run(
    id, input.userId, input.subscriptionId, input.provider, input.providerPiId ?? null,
    input.amountCents, input.currency, input.status, input.method, input.last4,
    input.description, input.failureReason ?? null, Date.now(),
  )
  const row = db.prepare(`SELECT * FROM payments WHERE id = ?`).get(id) as unknown as PaymentRow
  return paymentRow(row)
}

/* ─── Helpers ────────────────────────────────────────────────────────────── */
export function planFor(planId: PlanId): ServerPlan {
  return SERVER_PLANS[planId]
}

export function describePayment(planId: PlanId, cycle: BillingCycle): string {
  const p = SERVER_PLANS[planId]
  return `TankPilot ${p.name} — ${cycle === 'monthly' ? 'monatlich' : 'jährlich'}`
}

export { billingAmountCents }
export type { UserRow }
