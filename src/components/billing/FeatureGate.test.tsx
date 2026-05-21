import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { SubscriptionProvider, useSubscription } from '../../billing/SubscriptionContext'
import { FeatureGate, ProTag } from './FeatureGate'
import { FEATURE_KEYS } from '../../billing/plans'

function renderWith(children: React.ReactNode) {
  return render(
    <MemoryRouter>
      <SubscriptionProvider>{children}</SubscriptionProvider>
    </MemoryRouter>
  )
}

function PlanInjector({ plan, children }: { plan: 'free' | 'plus' | 'pro'; children: React.ReactNode }) {
  const { upgrade, downgrade } = useSubscription()
  // useEffect not needed — synchronous mutation
  if (plan === 'free') downgrade()
  else upgrade(plan, 'monthly')
  return <>{children}</>
}

describe('FeatureGate', () => {
  it('renders children when user has the feature', () => {
    localStorage.setItem('tp-subscription', JSON.stringify({
      planId: 'pro', cycle: 'monthly', renewsAt: null, cancelledAt: null, trialEndsAt: null,
    }))
    renderWith(
      <FeatureGate feature={FEATURE_KEYS.api}>
        <p>Premium content visible</p>
      </FeatureGate>
    )
    expect(screen.getByText('Premium content visible')).toBeInTheDocument()
  })

  it('renders nothing when user lacks feature and no fallback', () => {
    localStorage.setItem('tp-subscription', JSON.stringify({
      planId: 'free', cycle: 'monthly', renewsAt: null, cancelledAt: null, trialEndsAt: null,
    }))
    const { container } = renderWith(
      <FeatureGate feature={FEATURE_KEYS.predict}>
        <p>Hidden</p>
      </FeatureGate>
    )
    expect(container.textContent).toBe('')
  })

  it('renders fallback when provided', () => {
    localStorage.setItem('tp-subscription', JSON.stringify({
      planId: 'free', cycle: 'monthly', renewsAt: null, cancelledAt: null, trialEndsAt: null,
    }))
    renderWith(
      <FeatureGate feature={FEATURE_KEYS.predict} fallback={<p>Upgrade prompt</p>}>
        <p>Hidden</p>
      </FeatureGate>
    )
    expect(screen.getByText('Upgrade prompt')).toBeInTheDocument()
    expect(screen.queryByText('Hidden')).not.toBeInTheDocument()
  })

  it('shows locked overlay when showLocked=true', () => {
    localStorage.setItem('tp-subscription', JSON.stringify({
      planId: 'free', cycle: 'monthly', renewsAt: null, cancelledAt: null, trialEndsAt: null,
    }))
    renderWith(
      <FeatureGate feature={FEATURE_KEYS.predict} showLocked title="Locked" description="Upgrade to unlock">
        <p>Premium content</p>
      </FeatureGate>
    )
    expect(screen.getByText('Locked')).toBeInTheDocument()
    expect(screen.getByText('Upgrade to unlock')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Jetzt upgraden/i })).toBeInTheDocument()
  })
})

describe('ProTag', () => {
  it('renders "Plus" by default', () => {
    render(<ProTag />)
    expect(screen.getByText('Plus')).toBeInTheDocument()
  })

  it('renders "Pro" when plan="pro"', () => {
    render(<ProTag plan="pro" />)
    expect(screen.getByText('Pro')).toBeInTheDocument()
  })
})

// Suppress unused warning for the test-helper component
void PlanInjector
