import { createContext, useContext, useState, useEffect, useCallback, useMemo, type ReactNode } from 'react'
import { api } from '../api/client'
import {
  type PlanId, type BillingCycle, hasFeature as planHasFeature,
  getFeatureValue as planFeatureValue, type FeatureKey,
} from './plans'
import { useAuth } from '../contexts/AuthContext'

export interface Subscription {
  planId: PlanId
  cycle: BillingCycle
  renewsAt: string | null
  cancelledAt: string | null
  trialEndsAt: string | null
}

interface ApiSubscription {
  id: string
  planId: PlanId
  cycle: BillingCycle
  status: 'active' | 'cancelled' | 'past_due' | 'incomplete'
  currentPeriodEnd: number
  cancelledAt: number | null
  trialEndsAt: number | null
}

const DEFAULT_SUBSCRIPTION: Subscription = {
  planId: 'free',
  cycle:  'monthly',
  renewsAt: null,
  cancelledAt: null,
  trialEndsAt: null,
}

interface SubscriptionContextValue {
  subscription: Subscription
  loading: boolean
  /** Re-fetch from backend (e.g. after a successful checkout). */
  refresh: () => Promise<void>
  upgrade: (planId: PlanId, cycle: BillingCycle) => void  // local-only optimistic update
  downgrade: () => void
  cancel: () => Promise<void>
  reactivate: () => Promise<void>
  hasFeature: (key: FeatureKey) => boolean
  featureValue: (key: FeatureKey) => boolean | string
}

const Ctx = createContext<SubscriptionContextValue | null>(null)

function apiToLocal(s: ApiSubscription | null): Subscription {
  if (!s) return DEFAULT_SUBSCRIPTION
  return {
    planId: s.planId,
    cycle:  s.cycle,
    renewsAt:    s.currentPeriodEnd ? new Date(s.currentPeriodEnd).toISOString() : null,
    cancelledAt: s.cancelledAt ? new Date(s.cancelledAt).toISOString() : null,
    trialEndsAt: s.trialEndsAt ? new Date(s.trialEndsAt).toISOString() : null,
  }
}

export function SubscriptionProvider({ children }: { children: ReactNode }) {
  const { status } = useAuth()
  const [subscription, setSubscription] = useState<Subscription>(DEFAULT_SUBSCRIPTION)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    if (status !== 'authenticated') {
      setSubscription(DEFAULT_SUBSCRIPTION)
      setLoading(false)
      return
    }
    try {
      const data = await api<{ subscription: ApiSubscription | null }>('/api/billing/subscription')
      setSubscription(apiToLocal(data.subscription))
    } catch {
      setSubscription(DEFAULT_SUBSCRIPTION)
    } finally {
      setLoading(false)
    }
  }, [status])

  useEffect(() => { void refresh() }, [refresh])

  const upgrade = useCallback((planId: PlanId, cycle: BillingCycle) => {
    // Optimistic update; the truth comes from /confirm + refresh()
    const renewMs = cycle === 'monthly' ? 30 * 24 * 3600 * 1000 : 365 * 24 * 3600 * 1000
    setSubscription({
      planId, cycle,
      renewsAt: new Date(Date.now() + renewMs).toISOString(),
      cancelledAt: null, trialEndsAt: null,
    })
  }, [])

  const downgrade = useCallback(() => setSubscription(DEFAULT_SUBSCRIPTION), [])

  const cancel = useCallback(async () => {
    try {
      const data = await api<{ subscription: ApiSubscription }>('/api/billing/subscription/cancel', { method: 'POST' })
      setSubscription(apiToLocal(data.subscription))
    } catch { /* surfaced by caller */ }
  }, [])

  const reactivate = useCallback(async () => {
    try {
      const data = await api<{ subscription: ApiSubscription }>('/api/billing/subscription/reactivate', { method: 'POST' })
      setSubscription(apiToLocal(data.subscription))
    } catch { /* */ }
  }, [])

  const value = useMemo<SubscriptionContextValue>(() => ({
    subscription, loading, refresh, upgrade, downgrade, cancel, reactivate,
    hasFeature:   (k) => planHasFeature(subscription.planId, k),
    featureValue: (k) => planFeatureValue(subscription.planId, k),
  }), [subscription, loading, refresh, upgrade, downgrade, cancel, reactivate])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useSubscription() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useSubscription must be used inside <SubscriptionProvider>')
  return v
}
