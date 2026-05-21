// Step 3 of the checkout flow: read-only summary of plan, billing address,
// and chosen payment method before the user confirms the purchase.
import { motion } from 'framer-motion'
import { Sparkles, Shield } from 'lucide-react'
import { Badge } from '../../components/ui'
import { getPlan, type BillingCycle } from '../../billing/plans'
import { detectCardBrand, type PaymentMethod } from '../../billing/payment'
import { BrandLogo } from './BrandLogo'

export function ReviewStep({
  plan, cycle, billing, method, card, iban,
}: {
  plan: ReturnType<typeof getPlan>
  cycle: BillingCycle
  billing: { fullName: string; email: string; company: string; street: string; postal: string; city: string; country: string }
  method: PaymentMethod
  card: { number: string; expiry: string; cvc: string; name: string }
  iban: string
}) {
  return (
    <motion.section
      initial={{ opacity: 0, x: 12 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -12 }}
      transition={{ duration: 0.2 }}
      className="rounded-2xl glass p-6"
    >
      <h2 className="text-lg font-bold text-[var(--text-primary)] mb-5">Bestellung überprüfen</h2>

      {/* Plan */}
      <SummaryRow label="Plan" >
        <div className="flex items-center gap-2">
          <Sparkles className="h-3.5 w-3.5 text-[oklch(0.82_0.16_200)]" />
          <span className="font-semibold text-[var(--text-primary)]">{plan.name}</span>
          <Badge variant="brand" size="sm">{cycle === 'monthly' ? 'Monatlich' : 'Jährlich'}</Badge>
        </div>
      </SummaryRow>

      {/* Billing address */}
      <SummaryRow label="Rechnungsadresse" >
        <div className="text-sm text-[var(--text-secondary)] leading-relaxed">
          <p>{billing.fullName}{billing.company && ` · ${billing.company}`}</p>
          <p>{billing.street}</p>
          <p>{billing.postal} {billing.city}, {billing.country}</p>
          <p className="text-xs text-[var(--text-tertiary)] mt-1">{billing.email}</p>
        </div>
      </SummaryRow>

      {/* Payment */}
      <SummaryRow label="Bezahlung" >
        {method === 'card' && (
          <div className="flex items-center gap-2">
            <BrandLogo brand={detectCardBrand(card.number).name} />
            <span className="font-mono text-sm text-[var(--text-primary)]">
              •••• •••• •••• {card.number.replace(/\s/g, '').slice(-4)}
            </span>
            <span className="text-xs text-[var(--text-tertiary)]">{card.expiry}</span>
          </div>
        )}
        {method === 'sepa' && (
          <div>
            <p className="font-mono text-sm text-[var(--text-primary)]">
              {iban.slice(0, 4)} ···· ···· ···· {iban.slice(-4)}
            </p>
            <p className="text-xs text-[var(--text-tertiary)]">SEPA-Lastschrift</p>
          </div>
        )}
        {method === 'paypal' && <p className="text-sm text-[var(--text-primary)]">PayPal</p>}
        {method === 'apple_pay' && <p className="text-sm text-[var(--text-primary)]">Apple Pay</p>}
      </SummaryRow>

      <div className="mt-5 flex items-start gap-2 rounded-xl bg-[oklch(0.74_0.18_155/0.08)] border border-[oklch(0.74_0.18_155/0.2)] px-4 py-3">
        <Shield className="h-4 w-4 shrink-0 text-[oklch(0.74_0.18_155)] mt-0.5" />
        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
          Durch Klick auf <strong>"Jetzt bezahlen"</strong> stimmst du den AGB und der Aktivierung deines Abonnements zu.
          Du kannst jederzeit kündigen.
        </p>
      </div>
    </motion.section>
  )
}

function SummaryRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-3 border-b border-[var(--border-subtle)] last:border-0">
      <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-tertiary)] w-32 shrink-0">{label}</p>
      <div className="flex-1 min-w-0 text-right sm:text-left">{children}</div>
    </div>
  )
}
