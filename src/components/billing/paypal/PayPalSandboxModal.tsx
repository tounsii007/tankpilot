/**
 * Mock sandbox modal that mimics the real PayPal popup.
 * Used by MockPaypalButton to simulate the approve/cancel flow.
 */

import { motion } from 'framer-motion'
import { Loader2, X, Check } from 'lucide-react'
import { PayPalWordmark } from './PayPalWordmark'

export function PayPalSandboxModal({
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
