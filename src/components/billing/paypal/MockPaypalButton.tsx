/**
 * Mock PayPal button — fully functional path that round-trips the same
 * backend endpoints as the real SDK, but renders a branded button +
 * sandbox modal instead of loading paypal.com scripts.
 */

import { useState } from 'react'
import { AnimatePresence } from 'framer-motion'
import { Loader2 } from 'lucide-react'
import { api, ApiError } from '../../../api/client'
import type { PayPalButtonProps } from '../PayPalButton'
import { PayPalWordmark } from './PayPalWordmark'
import { PayPalSandboxModal } from './PayPalSandboxModal'

export function MockPaypalButton({ planId, cycle, promoCode, onSuccess, onError, disabled }: PayPalButtonProps) {
  const [showSandbox, setShowSandbox] = useState(false)
  const [processing, setProcessing] = useState(false)
  const [orderId, setOrderId] = useState<string | null>(null)
  const [amountEur, setAmountEur] = useState<number | null>(null)

  const startOrder = async () => {
    setProcessing(true)
    try {
      const order = await api<{ orderId: string; amountCents: number }>('/api/billing/paypal/create-order', {
        method: 'POST',
        body: { planId, cycle, promoCode },
      })
      setOrderId(order.orderId)
      setAmountEur(order.amountCents / 100)
      setShowSandbox(true)
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'PayPal-Fehler'
      onError?.(msg)
    } finally {
      setProcessing(false)
    }
  }

  const approve = async () => {
    if (!orderId) return
    setProcessing(true)
    try {
      const result = await api<{ payerEmail: string | null }>('/api/billing/paypal/capture-order', {
        method: 'POST',
        body: { orderId, planId, cycle },
      })
      setShowSandbox(false)
      onSuccess({ orderId, payerEmail: result.payerEmail })
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'PayPal-Capture-Fehler'
      onError?.(msg)
    } finally {
      setProcessing(false)
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={startOrder}
        disabled={disabled || processing}
        className="group relative inline-flex h-11 w-full items-center justify-center gap-2 overflow-hidden rounded-lg border border-[#003087] bg-[#FFC439] text-[#003087] font-semibold text-sm transition-all duration-200 hover:bg-[#F0B72E] hover:scale-[1.01] active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {processing
          ? <Loader2 className="h-4 w-4 animate-spin" />
          : <PayPalWordmark />
        }
      </button>

      <AnimatePresence>
        {showSandbox && (
          <PayPalSandboxModal
            amountEur={amountEur ?? 0}
            onCancel={() => setShowSandbox(false)}
            onApprove={approve}
            processing={processing}
          />
        )}
      </AnimatePresence>
    </>
  )
}
