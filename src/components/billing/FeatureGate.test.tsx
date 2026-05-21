import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

vi.mock('../../api/client', () => ({
  api: vi.fn(),
  ApiError: class ApiError extends Error {
    status = 0; body: unknown = null
    constructor(_s: number, m: string) { super(m) }
  },
}))

vi.mock('../../contexts/AuthContext', () => ({
  useAuth: () => ({
    status: 'authenticated',
    user: { id: 'u1', email: 'a@b.de', emailVerified: true, fullName: 'A', avatarUrl: null, oauthProvider: null, createdAt: 0 },
    login: vi.fn(), logout: vi.fn(), register: vi.fn(), refresh: vi.fn(),
  }),
  AuthProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}))

import { SubscriptionProvider } from '../../billing/SubscriptionContext'
import { FeatureGate, ProTag } from './FeatureGate'
import { FEATURE_KEYS } from '../../billing/plans'
import { api } from '../../api/client'

const mockApi = vi.mocked(api)

function withSubscription(planId: 'free' | 'plus' | 'pro') {
  mockApi.mockResolvedValueOnce({
    subscription: planId === 'free' ? null : {
      id: 's1', planId, cycle: 'monthly', status: 'active',
      currentPeriodEnd: Date.now() + 1e9, cancelledAt: null, trialEndsAt: null,
    },
  })
}

const renderWith = (ui: React.ReactNode) =>
  render(<MemoryRouter><SubscriptionProvider>{ui}</SubscriptionProvider></MemoryRouter>)

beforeEach(() => { mockApi.mockReset() })

describe('FeatureGate', () => {
  it('renders children when user has the feature (pro plan, api feature)', async () => {
    withSubscription('pro')
    renderWith(
      <FeatureGate feature={FEATURE_KEYS.api}>
        <p>Premium content visible</p>
      </FeatureGate>
    )
    await waitFor(() => expect(screen.getByText('Premium content visible')).toBeInTheDocument())
  })

  it('renders nothing when user lacks feature and no fallback', async () => {
    withSubscription('free')
    const { container } = renderWith(
      <FeatureGate feature={FEATURE_KEYS.predict}>
        <p>Hidden</p>
      </FeatureGate>
    )
    await waitFor(() => expect(container.textContent).toBe(''))
  })

  it('renders fallback when provided', async () => {
    withSubscription('free')
    renderWith(
      <FeatureGate feature={FEATURE_KEYS.predict} fallback={<p>Upgrade prompt</p>}>
        <p>Hidden</p>
      </FeatureGate>
    )
    await waitFor(() => expect(screen.getByText('Upgrade prompt')).toBeInTheDocument())
    expect(screen.queryByText('Hidden')).not.toBeInTheDocument()
  })

  it('shows locked overlay when showLocked=true', async () => {
    withSubscription('free')
    renderWith(
      <FeatureGate feature={FEATURE_KEYS.predict} showLocked title="Locked" description="Upgrade to unlock">
        <p>Premium content</p>
      </FeatureGate>
    )
    await waitFor(() => expect(screen.getByText('Locked')).toBeInTheDocument())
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
