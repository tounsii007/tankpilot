import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Loader2, X, Check } from 'lucide-react'
import { api, ApiError } from '../../api/client'
import type { PlanId, BillingCycle } from '../../billing/plans'

interface PayPalButtonProps {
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

/* ─── Mock path — fully functional, talks to backend ─────────────────────── */
function MockPaypalButton({ planId, cycle, promoCode, onSuccess, onError, disabled }: PayPalButtonProps) {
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

/* ─── Real PayPal SDK path ───────────────────────────────────────────────── */
function RealPaypalButton({ clientId, planId, cycle, promoCode, onSuccess, onError, disabled }: PayPalButtonProps) {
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

/* ─── Mock sandbox modal — looks like the real PayPal popup ──────────────── */
function PayPalSandboxModal({
  amountEur, onCancel, onApprove, processing,
}: { amountEur: number; onCancel: () => void; onApprove: () => void; processing: boolean }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[400] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
    >
      <motion.div
        initial={{ scale: 0.96, y: 16 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.96, y: 8 }}
        className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl"
      >
        {/* PayPal-style header */}
        <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4">
          <PayPalWordmark dark />
          <button
            onClick={onCancel}
            disabled={processing}
            className="rounded p-1 text-gray-500 hover:bg-gray-100 hover:text-gray-700 disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-6 py-6 text-[#0f172a]">
          <div className="mb-4 inline-block rounded bg-[#fef3c7] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#92400e]">
            Sandbox / Mock-Modus
          </div>
          <h2 className="text-lg font-semibold">Mit PayPal bezahlen</h2>
          <p className="mt-1 text-sm text-gray-600">
            Du wirst <strong>{amountEur.toFixed(2).replace('.', ',')} €</strong> bezahlen.
          </p>

          <div className="mt-5 rounded-lg border border-gray-200 px-4 py-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-gray-600">PayPal-Konto</span>
              <span className="font-medium">sandbox.buyer@example.com</span>
            </div>
            <div className="mt-1 flex items-center justify-between">
              <span className="text-gray-600">Zahlungsmethode</span>
              <span className="font-medium">PayPal-Guthaben</span>
            </div>
          </div>

          <div className="mt-6 flex gap-2">
            <button
              onClick={onCancel}
              disabled={processing}
              className="flex-1 h-10 rounded-lg border border-gray-300 px-4 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
            >
              Abbrechen
            </button>
            <button
              onClick={onApprove}
              disabled={processing}
              className="flex-1 h-10 rounded-lg bg-[#0070BA] px-4 text-sm font-semibold text-white hover:bg-[#005ea6] disabled:opacity-50 inline-flex items-center justify-center gap-2"
            >
              {processing
                ? <Loader2 className="h-4 w-4 animate-spin" />
                : <><Check className="h-4 w-4" /> Jetzt bezahlen</>}
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  )
}

/* ─── Brand wordmark ─────────────────────────────────────────────────────── */
function PayPalWordmark({ dark = false }: { dark?: boolean }) {
  const blue   = dark ? '#003087' : '#003087'
  const accent = dark ? '#009CDE' : '#009CDE'
  return (
    <svg width="74" height="20" viewBox="0 0 74 20" aria-label="PayPal" role="img">
      <path fill={blue} d="M28.4 5.7H24c-.3 0-.6.2-.6.5l-1.8 11.3c0 .2.1.4.4.4h2.2c.2 0 .4-.2.5-.4l.5-3c0-.3.3-.5.6-.5h1.4c2.9 0 4.6-1.4 5-4.2.2-1.2 0-2.2-.5-2.9-.7-.8-1.9-1.2-3.4-1.2zm.5 4.1c-.2 1.5-1.4 1.5-2.5 1.5h-.7l.5-3c0-.2.2-.3.4-.3h.3c.8 0 1.5 0 1.9.4.2.3.3.7.1 1.4z"/>
      <path fill={blue} d="M39 9.6h-2.2c-.2 0-.4.1-.4.3l-.1.6-.2-.2c-.5-.7-1.5-.9-2.5-.9-2.4 0-4.4 1.8-4.8 4.3-.2 1.3.1 2.5.8 3.3.6.7 1.6 1.1 2.7 1.1 1.9 0 3-1.2 3-1.2l-.1.6c0 .2.1.4.4.4h2c.3 0 .6-.2.6-.5L40 10c0-.2-.2-.4-.4-.4h-.6zm-3.1 4.2c-.2 1.2-1.2 2-2.5 2-.6 0-1.1-.2-1.4-.6-.3-.4-.4-.9-.3-1.5.2-1.2 1.2-2 2.4-2 .6 0 1.1.2 1.4.6.3.3.5.9.4 1.5z"/>
      <path fill={blue} d="M51.4 9.6h-2.2c-.2 0-.4.1-.5.3l-3 4.5-1.3-4.3c-.1-.3-.3-.5-.6-.5h-2.2c-.3 0-.5.3-.4.5l2.4 7.1-2.3 3.2c-.2.2 0 .6.3.6h2.2c.2 0 .4-.1.5-.3l7.3-10.5c.2-.2 0-.6-.2-.6z"/>
      <path fill={accent} d="M58.7 5.7h-4.4c-.3 0-.6.2-.6.5L52 17.5c0 .2.1.4.4.4h2.3c.2 0 .4-.1.4-.3l.5-3.2c0-.3.3-.5.6-.5h1.4c2.9 0 4.6-1.4 5-4.2.2-1.2 0-2.2-.5-2.9-.6-.8-1.8-1.1-3.4-1.1zm.6 4.1c-.2 1.5-1.4 1.5-2.5 1.5h-.6l.5-3c0-.2.2-.3.4-.3h.3c.8 0 1.5 0 1.9.4.2.3.2.7 0 1.4z"/>
      <path fill={accent} d="M69.2 9.6H67c-.2 0-.4.1-.4.3l-.1.6-.2-.2c-.5-.7-1.5-.9-2.5-.9-2.4 0-4.4 1.8-4.8 4.3-.2 1.3.1 2.5.8 3.3.6.7 1.6 1.1 2.7 1.1 1.9 0 3-1.2 3-1.2l-.1.6c0 .2.1.4.4.4h2c.3 0 .6-.2.6-.5L70.2 10c0-.2-.2-.4-.4-.4h-.6zm-3.1 4.2c-.2 1.2-1.2 2-2.5 2-.6 0-1.1-.2-1.4-.6-.3-.4-.4-.9-.3-1.5.2-1.2 1.2-2 2.4-2 .6 0 1.1.2 1.4.6.3.3.5.9.4 1.5z"/>
      <path fill={accent} d="M72.9 5.9L71 17.5c0 .2.1.4.4.4H73.3c.3 0 .6-.2.6-.5l1.8-11.3c0-.2-.1-.4-.4-.4h-2.1c-.2 0-.3.1-.3.2z"/>
    </svg>
  )
}

declare global {
  interface Window {
    paypal?: {
      Buttons?: (opts: unknown) => { render: (sel: string) => Promise<void> }
    }
  }
}
