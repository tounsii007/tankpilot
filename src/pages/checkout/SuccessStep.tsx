// Final state of the checkout flow: confirmation screen with order id and
// links into the app shown after a successful payment.
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Check, ArrowRight } from 'lucide-react'
import { getPlan } from '../../billing/plans'

export function SuccessStep({
  plan, email, total,
}: { plan: ReturnType<typeof getPlan>; email: string; total: number }) {
  const orderId = useMemo(() => `TP-${Date.now().toString(36).toUpperCase()}`, [])
  return (
    <motion.section
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
      className="rounded-3xl glass-strong p-8 sm:p-12 text-center max-w-2xl mx-auto"
    >
      <motion.div
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ delay: 0.2, type: 'spring', stiffness: 200, damping: 15 }}
        className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-[oklch(0.74_0.18_155)] to-[oklch(0.65_0.24_252)] shadow-[0_0_40px_oklch(0.74_0.18_155/0.5)]"
      >
        <Check className="h-10 w-10 text-white" strokeWidth={3} />
      </motion.div>

      <h1 className="text-3xl font-extrabold text-[var(--text-primary)]">Willkommen bei {plan.name}!</h1>
      <p className="mt-3 text-[var(--text-secondary)]">
        Deine Zahlung war erfolgreich. Eine Bestätigung wurde an <strong>{email}</strong> gesendet.
      </p>

      <div className="mt-8 inline-flex flex-col gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elev-2)] px-6 py-4 text-left">
        <div className="flex items-center justify-between gap-8">
          <span className="text-xs text-[var(--text-tertiary)]">Bestell-Nr.</span>
          <span className="font-mono text-sm text-[var(--text-primary)]">{orderId}</span>
        </div>
        <div className="flex items-center justify-between gap-8">
          <span className="text-xs text-[var(--text-tertiary)]">Bezahlt</span>
          <span className="font-bold text-[var(--text-primary)]">{total.toFixed(2).replace('.', ',')} €</span>
        </div>
      </div>

      <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
        <Link to="/dashboard" className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[oklch(0.55_0.24_252)] to-[oklch(0.65_0.24_295)] px-6 py-3 text-sm font-semibold text-white shadow-[0_0_24px_oklch(0.65_0.24_252/0.35)] hover:scale-105 transition-transform">
          Zum Dashboard
          <ArrowRight className="h-4 w-4" />
        </Link>
        <Link to="/settings" className="inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--border-default)] glass px-6 py-3 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
          Abonnement verwalten
        </Link>
      </div>
    </motion.section>
  )
}
