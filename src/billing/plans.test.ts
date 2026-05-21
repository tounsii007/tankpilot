import { describe, it, expect } from 'vitest'
import {
  PLANS,
  getPlan,
  priceFor,
  yearlySavingsPct,
  hasFeature,
  getFeatureValue,
  FEATURE_KEYS,
} from './plans'

describe('plans definition', () => {
  it('exposes exactly three plans: free, plus, pro', () => {
    expect(PLANS).toHaveLength(3)
    expect(PLANS.map(p => p.id)).toEqual(['free', 'plus', 'pro'])
  })

  it('free plan is free (priceMonthly = 0)', () => {
    expect(getPlan('free').priceMonthly).toBe(0)
    expect(getPlan('free').priceYearly).toBe(0)
  })

  it('plus and pro have non-zero prices', () => {
    expect(getPlan('plus').priceMonthly).toBeGreaterThan(0)
    expect(getPlan('pro').priceMonthly).toBeGreaterThan(getPlan('plus').priceMonthly)
  })

  it('every plan has the same feature keys', () => {
    const free = new Set(getPlan('free').features.map(f => f.key))
    const plus = new Set(getPlan('plus').features.map(f => f.key))
    const pro  = new Set(getPlan('pro').features.map(f => f.key))
    expect(plus.size).toBe(free.size)
    expect(pro.size).toBe(free.size)
    for (const k of free) {
      expect(plus.has(k)).toBe(true)
      expect(pro.has(k)).toBe(true)
    }
  })

  it('getPlan falls back to free for unknown ids', () => {
    // @ts-expect-error testing fallback
    expect(getPlan('unknown').id).toBe('free')
  })
})

describe('priceFor', () => {
  it('returns monthly price for monthly cycle', () => {
    expect(priceFor(getPlan('plus'), 'monthly')).toBe(4.99)
  })
  it('returns yearly price for yearly cycle', () => {
    expect(priceFor(getPlan('plus'), 'yearly')).toBe(3.99)
  })
})

describe('yearlySavingsPct', () => {
  it('returns 0 for free plan', () => {
    expect(yearlySavingsPct(getPlan('free'))).toBe(0)
  })

  it('returns 20% for plus (3.99/4.99 ≈ 20% off)', () => {
    expect(yearlySavingsPct(getPlan('plus'))).toBeCloseTo(20, 0)
  })

  it('returns 23% for pro', () => {
    // 1 - 9.99 / 12.99 = ~23%
    const pct = yearlySavingsPct(getPlan('pro'))
    expect(pct).toBeGreaterThan(20)
    expect(pct).toBeLessThan(25)
  })
})

describe('hasFeature', () => {
  it('free plan has vehicles (returns true because included is a string)', () => {
    expect(hasFeature('free', FEATURE_KEYS.vehicles)).toBe(true)
  })

  it('free plan does NOT have AI prediction', () => {
    expect(hasFeature('free', FEATURE_KEYS.predict)).toBe(false)
  })

  it('plus plan HAS AI prediction', () => {
    expect(hasFeature('plus', FEATURE_KEYS.predict)).toBe(true)
  })

  it('plus plan does NOT have priority support', () => {
    expect(hasFeature('plus', FEATURE_KEYS.priority)).toBe(false)
  })

  it('pro plan HAS priority support and API', () => {
    expect(hasFeature('pro', FEATURE_KEYS.priority)).toBe(true)
    expect(hasFeature('pro', FEATURE_KEYS.api)).toBe(true)
  })
})

describe('getFeatureValue', () => {
  it('returns string limits for free', () => {
    expect(getFeatureValue('free', FEATURE_KEYS.vehicles)).toBe('1 Fahrzeug')
    expect(getFeatureValue('free', FEATURE_KEYS.priceAlerts)).toBe('3 Alarme')
  })

  it('returns "Unbegrenzt" for pro', () => {
    expect(getFeatureValue('pro', FEATURE_KEYS.vehicles)).toBe('Unbegrenzt')
  })

  it('returns true for boolean-included features', () => {
    expect(getFeatureValue('plus', FEATURE_KEYS.adFree)).toBe(true)
  })

  it('returns false for excluded features', () => {
    expect(getFeatureValue('free', FEATURE_KEYS.predict)).toBe(false)
  })
})
