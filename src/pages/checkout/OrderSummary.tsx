// Right-rail sidebar of the checkout flow: plan recap, promo code entry,
// and the running tax/discount breakdown. Visible during billing/payment/review.
import { Lock, Tag, X } from 'lucide-react'
import { Button } from '../../components/ui'
import { getPlan, yearlySavingsPct, type BillingCycle } from '../../billing/plans'
import { computeTotals } from '../../billing/payment'

export function OrderSummary({
  plan, cycle, billedAmount, promo, totals, promoInput, setPromoInput, onApplyPromo, onClearPromo,
}: {
  plan: ReturnType<typeof getPlan>
  cycle: BillingCycle
  billedAmount: number
  promo: { code: string; discount: number } | null
  totals: ReturnType<typeof computeTotals>
  promoInput: string
  setPromoInput: (s: string) => void
  onApplyPromo: () => void
  onClearPromo: () => void
}) {
  return (
    <aside className="sticky top-24 self-start rounded-2xl glass-strong p-5">
      <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-tertiary)] mb-3">Bestellübersicht</p>

      {/* Plan */}
      <div className="flex items-start justify-between gap-3 mb-4">
        <div>
          <p className="font-semibold text-[var(--text-primary)]">{plan.name}</p>
          <p className="text-xs text-[var(--text-tertiary)]">
            {cycle === 'monthly' ? 'Monatlich' : `Jährlich (−${yearlySavingsPct(plan)}%)`}
          </p>
        </div>
        <p className="font-semibold text-[var(--text-primary)] tabular-nums">
          {billedAmount.toFixed(2).replace('.', ',')} €
        </p>
      </div>

      {/* Promo */}
      <div className="mb-4 border-y border-[var(--border-subtle)] py-4">
        {promo ? (
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Tag className="h-3 w-3 text-[oklch(0.74_0.18_155)]" />
              <span className="text-xs font-mono font-bold text-[oklch(0.74_0.18_155)]">{promo.code}</span>
              <span className="text-xs text-[var(--text-tertiary)]">−{promo.discount.toFixed(2).replace('.', ',')} €</span>
            </div>
            <button onClick={onClearPromo} className="text-[var(--text-disabled)] hover:text-[var(--text-primary)]">
              <X className="h-3 w-3" />
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={promoInput}
              onChange={e => setPromoInput(e.target.value.toUpperCase())}
              placeholder="Gutschein-Code"
              className="flex-1 h-8 rounded-lg border border-[var(--border-default)] bg-transparent px-3 text-xs text-[var(--text-primary)] outline-none focus:border-[oklch(0.65_0.24_252/0.6)]"
            />
            <Button variant="secondary" size="xs" onClick={onApplyPromo} disabled={!promoInput.trim()}>
              Anwenden
            </Button>
          </div>
        )}
        {!promo && (
          <p className="mt-1.5 text-[10px] text-[var(--text-disabled)]">
            Versuch: <span className="font-mono">WELCOME</span>, <span className="font-mono">TANK10</span>
          </p>
        )}
      </div>

      {/* Tax breakdown */}
      <div className="space-y-1.5 text-xs">
        <div className="flex items-center justify-between text-[var(--text-tertiary)]">
          <span>Zwischensumme</span>
          <span className="tabular-nums">{billedAmount.toFixed(2).replace('.', ',')} €</span>
        </div>
        {totals.discount > 0 && (
          <div className="flex items-center justify-between text-[oklch(0.74_0.18_155)]">
            <span>Rabatt</span>
            <span className="tabular-nums">−{totals.discount.toFixed(2).replace('.', ',')} €</span>
          </div>
        )}
        <div className="flex items-center justify-between text-[var(--text-tertiary)]">
          <span>MwSt. (19%)</span>
          <span className="tabular-nums">{totals.tax.toFixed(2).replace('.', ',')} €</span>
        </div>
        <div className="mt-2 flex items-center justify-between border-t border-[var(--border-subtle)] pt-2.5 text-sm font-bold text-[var(--text-primary)]">
          <span>Gesamt</span>
          <span className="tabular-nums text-base">{totals.total.toFixed(2).replace('.', ',')} €</span>
        </div>
      </div>

      <div className="mt-4 flex items-center gap-1.5 text-[10px] text-[var(--text-disabled)]">
        <Lock className="h-2.5 w-2.5" />
        Verschlüsselte Verbindung
      </div>
    </aside>
  )
}
