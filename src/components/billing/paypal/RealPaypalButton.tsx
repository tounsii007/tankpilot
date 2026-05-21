/**
 * Real PayPal SDK wrapper — lazy-loads paypal.com/sdk/js and
 * renders the official Smart Buttons into #paypal-button-container.
 */

import { useState, useEffect } from 'react'
import { Loader2 } from 'lucide-react'
import { api } from '../../../api/client'
import type { PayPalButtonProps } from '../PayPalButton'

export function RealPaypalButton({ clientId, planId, cycle, promoCode, onSuccess, onError, disabled }: PayPalButtonProps) {
  const [ready, setReady] = useState(false)
  const [renderError, setRenderError] = useState<string | null>(null)

  // Lazy-load the SDK script
  useEffect(() => {
    if (typeof window === 'undefined') return
    if (window.paypal) { setReady(true); return }
    const script = document.createElement('script')
    script.src = `https://www.paypal.com/sdk/js?client-id=${encodeURIComponent(clientId)}&currency=EUR&intent=capture&components=buttons`
    script.async = true
    script.onload  = () => setReady(true)
    script.onerror = () => setRenderError('PayPal SDK konnte nicht geladen werden')
    document.head.appendChild(script)
    return () => { /* keep loaded for reuse */ }
  }, [clientId])

  // Render buttons after SDK is loaded
  useEffect(() => {
    if (!ready || !window.paypal) return
    const container = document.getElementById('paypal-button-container')
    if (!container) return
    container.innerHTML = ''
    try {
      window.paypal.Buttons!({
        style: { layout: 'horizontal', label: 'paypal', height: 44, shape: 'rect' },
        createOrder: async () => {
          const order = await api<{ orderId: string }>('/api/billing/paypal/create-order', {
            method: 'POST', body: { planId, cycle, promoCode },
          })
          return order.orderId
        },
        onApprove: async (data: { orderID: string }) => {
          try {
            const result = await api<{ payerEmail: string | null }>('/api/billing/paypal/capture-order', {
              method: 'POST', body: { orderId: data.orderID, planId, cycle },
            })
            onSuccess({ orderId: data.orderID, payerEmail: result.payerEmail })
          } catch (err) {
            onError?.(err instanceof Error ? err.message : 'Capture failed')
          }
        },
        onError: (err: unknown) => {
          onError?.(err instanceof Error ? err.message : 'PayPal error')
        },
      }).render('#paypal-button-container')
    } catch (err) {
      setRenderError(err instanceof Error ? err.message : 'PayPal render failed')
    }
  }, [ready, planId, cycle, promoCode, onSuccess, onError])

  if (renderError) {
    return (
      <div className="rounded-lg border border-[oklch(0.65_0.24_25/0.3)] bg-[oklch(0.65_0.24_25/0.08)] px-3 py-2 text-xs text-[oklch(0.65_0.24_25)]">
        {renderError}
      </div>
    )
  }
  return (
    <div className={disabled ? 'opacity-50 pointer-events-none' : ''}>
      <div id="paypal-button-container" />
      {!ready && (
        <div className="flex h-11 items-center justify-center rounded-lg bg-[#FFC439]">
          <Loader2 className="h-4 w-4 animate-spin text-[#003087]" />
        </div>
      )}
    </div>
  )
}

declare global {
  interface Window {
    paypal?: {
      Buttons?: (opts: unknown) => { render: (sel: string) => Promise<void> }
    }
  }
}
