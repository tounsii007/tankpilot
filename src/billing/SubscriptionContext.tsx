import { createContext, useContext, useState, useEffect, useMemo, type ReactNode } from 'react'
import { type PlanId, type BillingCycle, hasFeature as planHasFeature, getFeatureValue as planFeatureValue, type FeatureKey } from './plans'

export interface Subscription {
  planId: PlanId
  cycle: BillingCycle
  /** ISO timestamp of next billing date or null for free */
  renewsAt: string | null
  /** Subscription was cancelled but is still active until renewsAt */
  cancelledAt: string | null
  /** Trial state */
  trialEndsAt: string | null
}

const DEFAULT_SUBSCRIPTION: Subscription = {
  planId: 'free',
  cycle: 'monthly',
  renewsAt: null,
  cancelledAt: null,
  trialEndsAt: null,
}

const STORAGE_KEY = 'tp-subscription'

interface SubscriptionContextValue {
  subscription: Subscription
  setSubscription: (s: Subscription | ((prev: Subscription) => Subscription)) => void
  upgrade: (planId: PlanId, cycle: BillingCycle) => void
  downgrade: () => void
  cancel: () => void
  reactivate: () => void
  hasFeature: (key: FeatureKey) => boolean
  featureValue: (key: FeatureKey) => boolean | string
}

const Ctx = createContext<SubscriptionContextValue | null>(null)

export function SubscriptionProvider({ children }: { children: ReactNode }) {
  const [subscription, _setSub] = useState<Subscription>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (raw) return { ...DEFAULT_SUBSCRIPTION, ...JSON.parse(raw) }
    } catch { /* ignore */ }
    return DEFAULT_SUBSCRIPTION
  })

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(subscription))
  }, [subscription])

  const setSubscription = (s: Subscription | ((prev: Subscription) => Subscription)) => {
    _setSub(prev => typeof s === 'function' ? (s as (p: Subscription) => Subscription)(prev) : s)
  }

  const upgrade = (planId: PlanId, cycle: BillingCycle) => {
    const renewMs = cycle === 'monthly' ? 30 * 24 * 3600 * 1000 : 365 * 24 * 3600 * 1000
    _setSub({
      planId,
      cycle,
      renewsAt: new Date(Date.now() + renewMs).toISOString(),
      cancelledAt: null,
      trialEndsAt: null,
    })
  }

  const downgrade = () => _setSub(DEFAULT_SUBSCRIPTION)
  const cancel = () => _setSub(s => ({ ...s, cancelledAt: new Date().toISOString() }))
  const reactivate = () => _setSub(s => ({ ...s, cancelledAt: null }))

  const value = useMemo<SubscriptionContextValue>(() => ({
    subscription,
    setSubscription,
    upgrade,
    downgrade,
    cancel,
    reactivate,
    hasFeature:   (k) => planHasFeature(subscription.planId, k),
    featureValue: (k) => planFeatureValue(subscription.planId, k),
  }), [subscription])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useSubscription() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useSubscription must be used inside <SubscriptionProvider>')
  return v
}
