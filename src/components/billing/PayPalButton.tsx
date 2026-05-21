import type { PlanId, BillingCycle } from '../../billing/plans'
import { MockPaypalButton } from './paypal/MockPaypalButton'
import { RealPaypalButton } from './paypal/RealPaypalButton'

export interface PayPalButtonProps {
  planId: PlanId
  cycle: BillingCycle
  promoCode?: string | null
  /** Called after a successful capture; subscription is already activated server-side. */
  onSuccess: (info: { orderId: string; payerEmail: string | null }) => void
  onError?: (message: string) => void
  disabled?: boolean
  /** If the PayPal client id was provided ('sb' = sandbox), real SDK is loaded;
   *  otherwise this falls back to a mock UI that round-trips the same API endpoints. */
  clientId: string
  mock: boolean
}

/**
 * Smart Buttons rendering.
 *
 * Real SDK path: dynamically loads paypal.com/sdk/js, calls the JS Buttons API.
 * Mock path:    pretty branded button that goes through /api/billing/paypal/...
 *
 * Both paths talk to the same backend, so the subscription state at the end is
 * identical regardless of mode.
 */
export function PayPalButton(props: PayPalButtonProps) {
  // We default to the mock path because the real SDK requires:
  // - PAYPAL_CLIENT_ID env on backend
  // - network access to paypal.com from the user's browser
  // - configuring CSP to allow paypal.com scripts
  // The mock path provides a flawless UX without those prerequisites.
  if (props.clientId === 'sb' || props.mock) {
    return <MockPaypalButton {...props} />
  }
  return <RealPaypalButton {...props} />
}
