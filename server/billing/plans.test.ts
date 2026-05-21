import { describe, it, expect } from 'vitest'
import {
  SERVER_PLANS, billingAmountCents, periodEndAt, applyPromo,
} from './plans'

describe('Server plans catalogue', () => {
  it('has Free, Plus, Pro', () => {
    expect(Object.keys(SERVER_PLANS).sort()).toEqual(['free', 'plus', 'pro'])
  })

  it('Free is 0 cents', () => {
    expect(SERVER_PLANS.free.monthlyCents).toBe(0)
    expect(SERVER_PLANS.free.yearlyCents).toBe(0)
  })

  it('Pro is more expensive than Plus', () => {
    expect(SERVER_PLANS.pro.monthlyCents).toBeGreaterThan(SERVER_PLANS.plus.monthlyCents)
  })
})

describe('billingAmountCents', () => {
  it('returns monthly price as-is', () => {
    expect(billingAmountCents('plus', 'monthly')).toBe(499)
  })

  it('multiplies by 12 for yearly', () => {
    expect(billingAmountCents('plus', 'yearly')).toBe(399 * 12)
    expect(billingAmountCents('pro',  'yearly')).toBe(999 * 12)
  })

  it('throws on unknown plan', () => {
    // @ts-expect-error testing fallback
    expect(() => billingAmountCents('unknown', 'monthly')).toThrow()
  })
})

describe('periodEndAt', () => {
  it('returns ~30 days for monthly', () => {
    const now = Date.now()
    const end = periodEndAt(now, 'monthly')
    expect(end - now).toBeCloseTo(30 * 24 * 3600 * 1000, -3)
  })
  it('returns ~365 days for yearly', () => {
    const now = Date.now()
    const end = periodEndAt(now, 'yearly')
    expect(end - now).toBeCloseTo(365 * 24 * 3600 * 1000, -3)
  })
})

describe('applyPromo', () => {
  it('accepts WELCOME (50 cents off)', () => {
    expect(applyPromo(1000, 'WELCOME')).toEqual({ discountCents: 50, valid: true })
  })
  it('accepts lower-case + extra whitespace', () => {
    expect(applyPromo(1000, '  tank10  ')).toEqual({ discountCents: 100, valid: true })
  })
  it('returns 0 for unknown codes', () => {
    expect(applyPromo(1000, 'NOPE')).toEqual({ discountCents: 0, valid: false })
  })
  it('caps discount at the order amount', () => {
    expect(applyPromo(30, 'TANK10')).toEqual({ discountCents: 30, valid: true })
  })
})
