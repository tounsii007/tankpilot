import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

vi.mock('../api/client', () => {
  return {
    api: vi.fn(),
    ApiError: class ApiError extends Error {
      status: number
      body: unknown
      constructor(status: number, message: string, body: unknown) {
        super(message); this.status = status; this.body = body
      }
    },
  }
})

vi.mock('../contexts/AuthContext', () => {
  return {
    useAuth: () => ({
      status: 'authenticated',
      user: { id: 'u1', email: 'a@b.de', emailVerified: true, fullName: 'A', avatarUrl: null, oauthProvider: null, createdAt: 0 },
      login:    vi.fn(), logout:   vi.fn(),
      register: vi.fn(), refresh:  vi.fn(),
    }),
    AuthProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  }
})

import { SubscriptionProvider, useSubscription } from './SubscriptionContext'
import { FEATURE_KEYS } from './plans'
import { api } from '../api/client'

const mockApi = vi.mocked(api)

function Harness() {
  const sub = useSubscription()
  return (
    <div>
      <p data-testid="plan">{sub.subscription.planId}</p>
      <p data-testid="cycle">{sub.subscription.cycle}</p>
      <p data-testid="cancelled">{sub.subscription.cancelledAt ? 'yes' : 'no'}</p>
      <p data-testid="loading">{sub.loading ? 'yes' : 'no'}</p>
      <p data-testid="hasPredict">{String(sub.hasFeature(FEATURE_KEYS.predict))}</p>
      <p data-testid="hasApi">{String(sub.hasFeature(FEATURE_KEYS.api))}</p>
      <button onClick={() => sub.upgrade('plus', 'monthly')}>up-plus</button>
      <button onClick={() => sub.upgrade('pro', 'yearly')}>up-pro</button>
      <button onClick={() => sub.cancel()}>cancel</button>
      <button onClick={() => sub.reactivate()}>reactivate</button>
      <button onClick={() => sub.downgrade()}>downgrade</button>
    </div>
  )
}

const renderProvider = () => render(<SubscriptionProvider><Harness /></SubscriptionProvider>)

beforeEach(() => {
  mockApi.mockReset()
})

describe('SubscriptionContext (API-backed)', () => {
  it('starts on the free plan when API returns no subscription', async () => {
    mockApi.mockResolvedValueOnce({ subscription: null })
    renderProvider()
    await waitFor(() => expect(screen.getByTestId('loading')).toHaveTextContent('no'))
    expect(screen.getByTestId('plan')).toHaveTextContent('free')
    expect(screen.getByTestId('hasPredict')).toHaveTextContent('false')
  })

  it('initializes from /api/billing/subscription response', async () => {
    mockApi.mockResolvedValueOnce({
      subscription: {
        id: 's1', planId: 'pro', cycle: 'yearly', status: 'active',
        currentPeriodEnd: Date.now() + 1e9, cancelledAt: null, trialEndsAt: null,
      },
    })
    renderProvider()
    await waitFor(() => expect(screen.getByTestId('plan')).toHaveTextContent('pro'))
    expect(screen.getByTestId('cycle')).toHaveTextContent('yearly')
    expect(screen.getByTestId('hasApi')).toHaveTextContent('true')
  })

  it('upgrade() applies optimistic local update', async () => {
    mockApi.mockResolvedValueOnce({ subscription: null })
    const user = userEvent.setup()
    renderProvider()
    await waitFor(() => expect(screen.getByTestId('loading')).toHaveTextContent('no'))
    await user.click(screen.getByText('up-plus'))
    expect(screen.getByTestId('plan')).toHaveTextContent('plus')
    expect(screen.getByTestId('cycle')).toHaveTextContent('monthly')
  })

  it('cancel() calls the cancel endpoint', async () => {
    mockApi.mockResolvedValueOnce({ subscription: null })
    mockApi.mockResolvedValueOnce({
      subscription: {
        id: 's1', planId: 'plus', cycle: 'monthly', status: 'cancelled',
        currentPeriodEnd: Date.now() + 1e9, cancelledAt: Date.now(), trialEndsAt: null,
      },
    })
    const user = userEvent.setup()
    renderProvider()
    await waitFor(() => expect(screen.getByTestId('loading')).toHaveTextContent('no'))
    await user.click(screen.getByText('cancel'))
    expect(mockApi).toHaveBeenCalledWith('/api/billing/subscription/cancel', { method: 'POST' })
    await waitFor(() => expect(screen.getByTestId('cancelled')).toHaveTextContent('yes'))
  })

  it('reactivate() calls the reactivate endpoint', async () => {
    mockApi.mockResolvedValueOnce({ subscription: null })
    mockApi.mockResolvedValueOnce({
      subscription: {
        id: 's1', planId: 'plus', cycle: 'monthly', status: 'active',
        currentPeriodEnd: Date.now() + 1e9, cancelledAt: null, trialEndsAt: null,
      },
    })
    const user = userEvent.setup()
    renderProvider()
    await waitFor(() => expect(screen.getByTestId('loading')).toHaveTextContent('no'))
    await user.click(screen.getByText('reactivate'))
    expect(mockApi).toHaveBeenCalledWith('/api/billing/subscription/reactivate', { method: 'POST' })
  })

  it('downgrade() resets local state to free', async () => {
    mockApi.mockResolvedValueOnce({
      subscription: {
        id: 's1', planId: 'pro', cycle: 'yearly', status: 'active',
        currentPeriodEnd: Date.now() + 1e9, cancelledAt: null, trialEndsAt: null,
      },
    })
    const user = userEvent.setup()
    renderProvider()
    await waitFor(() => expect(screen.getByTestId('plan')).toHaveTextContent('pro'))
    await user.click(screen.getByText('downgrade'))
    expect(screen.getByTestId('plan')).toHaveTextContent('free')
  })

  it('feature checks reflect current plan', async () => {
    mockApi.mockResolvedValueOnce({
      subscription: {
        id: 's1', planId: 'plus', cycle: 'monthly', status: 'active',
        currentPeriodEnd: Date.now() + 1e9, cancelledAt: null, trialEndsAt: null,
      },
    })
    renderProvider()
    await waitFor(() => expect(screen.getByTestId('plan')).toHaveTextContent('plus'))
    expect(screen.getByTestId('hasPredict')).toHaveTextContent('true')
    expect(screen.getByTestId('hasApi')).toHaveTextContent('false')
  })
})
