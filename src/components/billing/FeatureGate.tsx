import { type ReactNode } from 'react'
import { Lock, Sparkles } from 'lucide-react'
import { useSubscription } from '../../billing/SubscriptionContext'
import type { FeatureKey, PlanId } from '../../billing/plans'
import { Link } from 'react-router-dom'

interface FeatureGateProps {
  feature: FeatureKey
  requiredPlan?: PlanId
  children: ReactNode
  fallback?: ReactNode
  /** If true, show child but apply a blur + lock overlay */
  showLocked?: boolean
  title?: string
  description?: string
}

/**
 * Conditionally renders premium content. If the user's plan does not include
 * the feature, shows a lock-overlay with upgrade CTA (or the optional fallback).
 */
export function FeatureGate({
  feature, requiredPlan = 'plus', children, fallback, showLocked = false, title, description,
}: FeatureGateProps) {
  const { hasFeature } = useSubscription()

  if (hasFeature(feature)) return <>{children}</>

  if (fallback) return <>{fallback}</>

  if (showLocked) {
    return (
      <div className="relative overflow-hidden rounded-2xl">
        {/* Blurred behind */}
        <div className="pointer-events-none select-none blur-sm opacity-40">{children}</div>

        {/* Overlay */}
        <div className="absolute inset-0 flex items-center justify-center bg-[oklch(0.09_0.025_254/0.6)] backdrop-blur-sm">
          <div className="flex flex-col items-center gap-3 text-center px-6 max-w-sm">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[oklch(0.55_0.24_252)] to-[oklch(0.68_0.27_340)] shadow-[0_0_24px_oklch(0.65_0.24_252/0.5)]">
              <Lock className="h-4 w-4 text-white" />
            </div>
            <div>
              <p className="font-semibold text-[var(--text-primary)]">{title ?? 'Premium-Funktion'}</p>
              <p className="mt-1 text-xs text-[var(--text-tertiary)]">{description ?? `Upgrade auf ${requiredPlan === 'pro' ? 'Pro' : 'Plus'}, um diese Funktion freizuschalten.`}</p>
            </div>
            <Link
              to={`/upgrade?plan=${requiredPlan}`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[oklch(0.55_0.24_252)] to-[oklch(0.65_0.24_295)] px-4 py-2 text-xs font-semibold text-white shadow-[0_0_24px_oklch(0.65_0.24_252/0.4)] hover:scale-105 transition-transform"
            >
              <Sparkles className="h-3 w-3" />
              Jetzt upgraden
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return null
}

/**
 * Inline indicator chip showing this is a Pro/Plus feature.
 * Useful next to feature labels.
 */
export function ProTag({ plan = 'plus' as PlanId, size = 'sm' as 'sm' | 'md' }) {
  const px = size === 'sm' ? 'px-1.5 py-0.5 text-[9px]' : 'px-2 py-0.5 text-[10px]'
  return (
    <span
      className={`inline-flex items-center gap-0.5 rounded-md border font-bold uppercase tracking-wider ${px}`}
      style={{
        background: plan === 'pro'
          ? 'linear-gradient(135deg, oklch(0.65 0.24 252 / 0.15), oklch(0.68 0.27 340 / 0.15))'
          : 'oklch(0.65 0.24 252 / 0.12)',
        color: plan === 'pro' ? 'oklch(0.82 0.16 200)' : 'oklch(0.82 0.16 200)',
        borderColor: plan === 'pro' ? 'oklch(0.68 0.27 340 / 0.3)' : 'oklch(0.65 0.24 252 / 0.3)',
      }}
    >
      <Sparkles className={size === 'sm' ? 'h-2 w-2' : 'h-2.5 w-2.5'} />
      {plan === 'pro' ? 'Pro' : 'Plus'}
    </span>
  )
}
