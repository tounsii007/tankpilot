/**
 * Server-side plan catalogue. Mirrors src/billing/plans.ts but is the
 * authoritative price source (clients send plan_id; server looks up €).
 */

export type PlanId      = 'free' | 'plus' | 'pro'
export type BillingCycle = 'monthly' | 'yearly'

export interface ServerPlan {
  id: PlanId
  monthlyCents: number   // 4_99 = 4.99 €
  yearlyCents:  number   // per month when paying yearly
  name: string
}

export const SERVER_PLANS: Record<PlanId, ServerPlan> = {
  free: { id: 'free', monthlyCents: 0,    yearlyCents: 0,    name: 'Free' },
  plus: { id: 'plus', monthlyCents: 499,  yearlyCents: 399,  name: 'Plus' },
  pro:  { id: 'pro',  monthlyCents: 1299, yearlyCents: 999,  name: 'Pro'  },
}

/** Returns the amount the customer is billed *per billing event*. */
export function billingAmountCents(planId: PlanId, cycle: BillingCycle): number {
  const plan = SERVER_PLANS[planId]
  if (!plan) throw new Error(`Unknown plan: ${planId}`)
  return cycle === 'monthly'
    ? plan.monthlyCents
    : plan.yearlyCents * 12   // yearly = 12 × monthly-equivalent
}

export function periodEndAt(now: number, cycle: BillingCycle): number {
  return cycle === 'monthly'
    ? now + 30  * 24 * 3600 * 1000
    : now + 365 * 24 * 3600 * 1000
}

export const PROMO_CODES_CENTS: Record<string, number> = {
  WELCOME:  50,   // -0.50 €
  TANK10:   100,  // -1.00 €
  YEARLY20: 200,  // -2.00 €
}

export function applyPromo(amountCents: number, code: string): { discountCents: number; valid: boolean } {
  const upper = code.trim().toUpperCase()
  const r = PROMO_CODES_CENTS[upper]
  if (!r) return { discountCents: 0, valid: false }
  return { discountCents: Math.min(r, amountCents), valid: true }
}
