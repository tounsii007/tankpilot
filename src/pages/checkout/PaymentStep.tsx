// Step 2 of the checkout flow: payment method tabs (card, SEPA, PayPal,
// Apple Pay) with inline validation and a live card preview. The private
// `CardPreview` helper at the bottom of this file renders the gradient card.
import { motion } from 'framer-motion'
import { CreditCard, Lock } from 'lucide-react'
import { Input } from '../../components/ui'
import type { BillingCycle } from '../../billing/plans'
import { PayPalButton } from '../../components/billing/PayPalButton'
import {
  formatCardNumber, detectCardBrand, formatExpiry, formatIban,
  type PaymentMethod,
} from '../../billing/payment'
import { BrandLogo } from './BrandLogo'

export function PaymentStep({
  method, setMethod, card, setCard, cardErr, iban, setIban, ibanErr,
  planId, cycle, promo, paypalConfig, onPaypalSuccess, onPaypalError,
}: {
  method: PaymentMethod
  setMethod: (m: PaymentMethod) => void
  card: { number: string; expiry: string; cvc: string; name: string }
  setCard: React.Dispatch<React.SetStateAction<{ number: string; expiry: string; cvc: string; name: string }>>
  cardErr: Record<string, string>
  iban: string
  setIban: (v: string) => void
  ibanErr: string | null
  planId: 'plus' | 'pro'
  cycle: BillingCycle
  promo: { code: string; discount: number } | null
  paypalConfig: { enabled: boolean; mock: boolean; clientId: string } | null
  onPaypalSuccess: (info: { orderId: string; payerEmail: string | null }) => void
  onPaypalError: (msg: string) => void
}) {
  const brand = detectCardBrand(card.number)

  return (
    <motion.section
      initial={{ opacity: 0, x: 12 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -12 }}
      transition={{ duration: 0.2 }}
      className="rounded-2xl glass p-6"
    >
      <h2 className="text-lg font-bold text-[var(--text-primary)] mb-1">Zahlungsmethode</h2>
      <p className="text-xs text-[var(--text-tertiary)] mb-5">Verschlüsselt und sicher verarbeitet.</p>

      {/* Method tabs */}
      <div className="mb-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {([
          { id: 'card',     label: 'Karte',     icon: <CreditCard /> },
          { id: 'sepa',     label: 'SEPA',      icon: <span className="text-xs font-bold">€</span> },
          { id: 'paypal',   label: 'PayPal',    icon: <span className="text-xs font-bold italic">P</span> },
          { id: 'apple_pay',label: 'Apple Pay', icon: <span className="text-xs font-bold"></span> },
        ] as { id: PaymentMethod; label: string; icon: React.ReactNode }[]).map(opt => (
          <button
            key={opt.id}
            onClick={() => setMethod(opt.id)}
            className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold transition-all ${
              method === opt.id
                ? 'border-[oklch(0.65_0.24_252/0.5)] bg-[oklch(0.65_0.24_252/0.1)] text-[oklch(0.82_0.16_200)]'
                : 'border-[var(--border-default)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
            }`}
          >
            <span className="[&_svg]:h-3.5 [&_svg]:w-3.5">{opt.icon}</span>
            {opt.label}
          </button>
        ))}
      </div>

      {/* Card form */}
      {method === 'card' && (
        <div className="flex flex-col gap-4">
          <Input
            label="Kartennummer"
            value={card.number}
            onChange={e => setCard(c => ({ ...c, number: formatCardNumber(e.target.value) }))}
            placeholder="4242 4242 4242 4242"
            leftIcon={<CreditCard />}
            rightIcon={brand.name !== 'unknown' ? <BrandLogo brand={brand.name} /> : undefined}
            error={cardErr.number}
            inputMode="numeric"
          />
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Ablauf (MM/JJ)"
              value={card.expiry}
              onChange={e => setCard(c => ({ ...c, expiry: formatExpiry(e.target.value) }))}
              placeholder="12/28"
              error={cardErr.expiry}
              inputMode="numeric"
            />
            <Input
              label="CVC"
              value={card.cvc}
              onChange={e => setCard(c => ({ ...c, cvc: e.target.value.replace(/\D/g, '').slice(0, brand.cvcLength) }))}
              placeholder={brand.cvcLength === 4 ? '1234' : '123'}
              error={cardErr.cvc}
              inputMode="numeric"
              maxLength={brand.cvcLength}
            />
          </div>
          <Input
            label="Karteninhaber"
            value={card.name}
            onChange={e => setCard(c => ({ ...c, name: e.target.value }))}
            placeholder="MAX MUSTERMANN"
            error={cardErr.name}
          />

          {/* Card preview */}
          <CardPreview brand={brand.name} number={card.number} expiry={card.expiry} name={card.name} />
        </div>
      )}

      {/* SEPA form */}
      {method === 'sepa' && (
        <div className="flex flex-col gap-4">
          <Input
            label="IBAN"
            value={iban}
            onChange={e => setIban(formatIban(e.target.value))}
            placeholder="DE89 3704 0044 0532 0130 00"
            error={ibanErr ?? undefined}
            hint="Lastschrift-Mandat wird erteilt"
            inputMode="text"
          />
          <p className="text-xs text-[var(--text-tertiary)] leading-relaxed">
            Durch Eingabe deiner IBAN ermächtigst du TankPilot, Zahlungen per SEPA-Lastschrift von deinem Konto einzuziehen.
          </p>
        </div>
      )}

      {/* PayPal — Smart Button (real SDK or mock) */}
      {method === 'paypal' && paypalConfig && (
        <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-elev-2)] p-5">
          <p className="text-sm font-medium text-[var(--text-primary)] mb-1">Mit PayPal bezahlen</p>
          <p className="text-xs text-[var(--text-tertiary)] mb-4">
            Du wirst zu PayPal weitergeleitet. {paypalConfig.mock && <span className="text-[oklch(0.82_0.17_80)] font-semibold">(Sandbox-Modus)</span>}
          </p>
          <PayPalButton
            clientId={paypalConfig.clientId}
            mock={paypalConfig.mock}
            planId={planId as 'plus' | 'pro'}
            cycle={cycle}
            promoCode={promo?.code}
            onSuccess={onPaypalSuccess}
            onError={onPaypalError}
          />
        </div>
      )}

      {/* Apple Pay placeholder (handled by Stripe Payment Request API in real Stripe mode) */}
      {method === 'apple_pay' && (
        <div className="rounded-2xl border border-dashed border-[var(--border-default)] bg-[var(--bg-elev-2)] p-6 text-center">
          <p className="text-sm font-medium text-[var(--text-primary)] mb-1">Apple Pay</p>
          <p className="text-xs text-[var(--text-tertiary)]">In Produktion via Stripe Payment Request API verfügbar. Wähle hier "Karte" für den Mock-Demo-Flow.</p>
        </div>
      )}

      <div className="mt-5 flex items-center gap-2 text-[10px] text-[var(--text-disabled)]">
        <Lock className="h-3 w-3" />
        SSL-verschlüsselt · PCI-DSS-konform · keine Kartendaten auf unseren Servern
      </div>
    </motion.section>
  )
}

/* ─── Card preview (local helper) ────────────────────────────────────────── */
function CardPreview({ brand, number, expiry, name }: { brand: string; number: string; expiry: string; name: string }) {
  return (
    <div className="relative overflow-hidden rounded-2xl p-5 text-white shadow-[0_8px_32px_-8px_oklch(0_0_0/0.5)]"
      style={{
        background: 'linear-gradient(135deg, oklch(0.30 0.10 254), oklch(0.45 0.24 280), oklch(0.55 0.27 320))',
      }}
    >
      <div className="pointer-events-none absolute -top-12 -right-12 h-32 w-32 rounded-full bg-white/10 blur-2xl" />
      <div className="pointer-events-none absolute -bottom-12 -left-12 h-32 w-32 rounded-full bg-white/5 blur-2xl" />

      <div className="flex items-start justify-between mb-8">
        <div>
          <p className="text-[10px] uppercase tracking-wider opacity-60">TankPilot Card</p>
          <p className="mt-0.5 text-sm font-semibold">Premium</p>
        </div>
        {brand !== 'unknown' && <BrandLogo brand={brand as 'visa'} />}
      </div>

      <p className="font-mono text-base tracking-[0.18em] tabular-nums">
        {number.padEnd(19, '•')}
      </p>

      <div className="mt-4 flex items-end justify-between gap-3">
        <div>
          <p className="text-[8px] uppercase tracking-wider opacity-60">Inhaber</p>
          <p className="text-xs font-medium uppercase">{name || 'NAME EINGEBEN'}</p>
        </div>
        <div>
          <p className="text-[8px] uppercase tracking-wider opacity-60">Ablauf</p>
          <p className="text-xs font-medium tabular-nums">{expiry || 'MM/JJ'}</p>
        </div>
      </div>
    </div>
  )
}
