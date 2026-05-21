import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SubscriptionProvider, useSubscription } from './SubscriptionContext'
import { FEATURE_KEYS } from './plans'

function Harness() {
  const sub = useSubscription()
  return (
    <div>
      <p data-testid="plan">{sub.subscription.planId}</p>
      <p data-testid="cycle">{sub.subscription.cycle}</p>
      <p data-testid="cancelled">{sub.subscription.cancelledAt ? 'yes' : 'no'}</p>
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

const provider = (ui: React.ReactNode) =>
  render(<SubscriptionProvider>{ui}</SubscriptionProvider>)

describe('SubscriptionContext', () => {
  it('starts on the free plan by default', () => {
    provider(<Harness />)
    expect(screen.getByTestId('plan')).toHaveTextContent('free')
    expect(screen.getByTestId('hasPredict')).toHaveTextContent('false')
  })

  it('upgrade("plus", "monthly") puts user on plus monthly', async () => {
    const user = userEvent.setup()
    provider(<Harness />)
    await user.click(screen.getByText('up-plus'))
    expect(screen.getByTestId('plan')).toHaveTextContent('plus')
    expect(screen.getByTestId('cycle')).toHaveTextContent('monthly')
    expect(screen.getByTestId('hasPredict')).toHaveTextContent('true')
    expect(screen.getByTestId('hasApi')).toHaveTextContent('false')
  })

  it('upgrade to pro unlocks API access', async () => {
    const user = userEvent.setup()
    provider(<Harness />)
    await user.click(screen.getByText('up-pro'))
    expect(screen.getByTestId('plan')).toHaveTextContent('pro')
    expect(screen.getByTestId('cycle')).toHaveTextContent('yearly')
    expect(screen.getByTestId('hasApi')).toHaveTextContent('true')
  })

  it('cancel() marks subscription as cancelled but keeps plan', async () => {
    const user = userEvent.setup()
    provider(<Harness />)
    await user.click(screen.getByText('up-plus'))
    await user.click(screen.getByText('cancel'))
    expect(screen.getByTestId('plan')).toHaveTextContent('plus')
    expect(screen.getByTestId('cancelled')).toHaveTextContent('yes')
  })

  it('reactivate() removes cancellation', async () => {
    const user = userEvent.setup()
    provider(<Harness />)
    await user.click(screen.getByText('up-plus'))
    await user.click(screen.getByText('cancel'))
    await user.click(screen.getByText('reactivate'))
    expect(screen.getByTestId('cancelled')).toHaveTextContent('no')
  })

  it('downgrade() restores free plan', async () => {
    const user = userEvent.setup()
    provider(<Harness />)
    await user.click(screen.getByText('up-pro'))
    await user.click(screen.getByText('downgrade'))
    expect(screen.getByTestId('plan')).toHaveTextContent('free')
    expect(screen.getByTestId('cycle')).toHaveTextContent('monthly')
  })

  it('persists subscription to localStorage', async () => {
    const user = userEvent.setup()
    provider(<Harness />)
    await user.click(screen.getByText('up-plus'))
    const raw = localStorage.getItem('tp-subscription')
    expect(raw).not.toBeNull()
    const parsed = JSON.parse(raw!)
    expect(parsed.planId).toBe('plus')
    expect(parsed.cycle).toBe('monthly')
  })

  it('restores subscription from localStorage on mount', () => {
    localStorage.setItem('tp-subscription', JSON.stringify({
      planId: 'pro',
      cycle: 'yearly',
      renewsAt: null,
      cancelledAt: null,
      trialEndsAt: null,
    }))
    provider(<Harness />)
    expect(screen.getByTestId('plan')).toHaveTextContent('pro')
    expect(screen.getByTestId('cycle')).toHaveTextContent('yearly')
  })

  it('renewsAt is set to a future date after upgrade', async () => {
    const user = userEvent.setup()
    provider(<Harness />)
    const before = Date.now()
    await user.click(screen.getByText('up-plus'))
    const raw = JSON.parse(localStorage.getItem('tp-subscription')!)
    expect(raw.renewsAt).toBeTruthy()
    expect(new Date(raw.renewsAt).getTime()).toBeGreaterThan(before)
  })
})
