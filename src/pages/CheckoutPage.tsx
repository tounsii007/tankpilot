import { useState, useEffect, useMemo } from 'react'
import { useNavigate, useSearchParams, Link } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  CreditCard, ChevronLeft, Lock, Shield, Check, X,
  Sparkles, ArrowRight, Tag, User, Mail,
} from 'lucide-react'
import { Button, Input, Badge, useToast } from '../components/ui'
import { AddressAutocomplete } from '../components/ui/AddressAutocomplete'
import type { GeoResult } from '../hooks/useGeocoder'
import { useT } from '../i18n/LocaleContext'
import {
  getPlan, priceFor, yearlySavingsPct, type PlanId, type BillingCycle,
} from '../billing/plans'
import { useSubscription } from '../billing/SubscriptionContext'
import { useAuth } from '../contexts/AuthContext'
import { api, ApiError } from '../api/client'
import { useBillingConfig } from '../hooks/useBillingConfig'
import { PayPalButton } from '../components/billing/PayPalButton'
import {
  formatCardNumber, detectCardBrand, luhnValid, formatExpiry, expiryValid,
  cvcValid, ibanValid, formatIban, postalValid, computeTotals, applyPromo,
  type PaymentMethod,
} from '../billing/payment'

/* ─── Step model ─────────────────────────────────────────────────────────── */
type Step = 'billing' | 'payment' | 'review' | 'success'

const STEPS: { id: Step; label: string }[] = [
  { id: 'billing', label: 'Adresse' },
  { id: 'payment', label: 'Bezahlung' },
  { id: 'review',  label: 'Überprüfung' },
]

/* ─── Brand SVGs (mini, inline) ──────────────────────────────────────────── */
const BrandLogo = ({ brand }: { brand: ReturnType<typeof detectCardBrand>['name'] }) => {
  const txt: Record<string, string> = { visa: 'VISA', mastercard: 'MC', amex: 'AMEX', discover: 'DISC', jcb: 'JCB', diners: 'DC', unknown: '••••' }
  const color: Record<string, string> = {
    visa: '#1A1F71', mastercard: '#EB001B', amex: '#006FCF',
    discover: '#FF6000', jcb: '#0E4C96', diners: '#0079BE', unknown: '#999',
  }
  return (
    <span
      className="inline-flex h-5 items-center justify-center rounded px-1.5 text-[9px] font-bold text-white"
      style={{ background: color[brand] }}
    >
      {txt[brand]}
    </span>
  )
}

/* ─── Page ───────────────────────────────────────────────────────────────── */
export default function CheckoutPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const toast = useToast()
  const t = useT()
  const { upgrade, refresh: refreshSubscription } = useSubscription()
  const { status: authStatus, user } = useAuth()
  const billingConfig = useBillingConfig()

  // Read URL params first (referenced by effects below)
  const planId = (params.get('plan') ?? 'plus') as PlanId
  const cycle  = (params.get('cycle') ?? 'yearly') as BillingCycle
  const plan = getPlan(planId)

  // Anonymous users cannot check out
  useEffect(() => {
    if (authStatus === 'unauthenticated') {
      navigate(`/login?next=${encodeURIComponent(`/checkout?plan=${planId}&cycle=${cycle}`)}`, { replace: true })
    }
  }, [authStatus, navigate, planId, cycle])

  // Bounce if invalid
  useEffect(() => {
    if (planId === 'free') navigate('/upgrade', { replace: true })
  }, [planId, navigate])

  const [step, setStep] = useState<Step>('billing')

  // Billing address
  const [billing, setBilling] = useState({
    fullName: '',
    email:    '',
    company:  '',
    street:   '',
    postal:   '',
    city:     '',
    country:  'DE',
  })

  // Pre-fill name + email once the auth user loads
  useEffect(() => {
    if (user) {
      setBilling(b => ({
        ...b,
        fullName: b.fullName || user.fullName || '',
        email:    b.email    || user.email    || '',
      }))
    }
  }, [user])
  const [billingErr, setBillingErr] = useState<Record<string, string>>({})

  // Payment
  const [method, setMethod] = useState<PaymentMethod>('card')
  const [card, setCard] = useState({ number: '', expiry: '', cvc: '', name: '' })
  const [cardErr, setCardErr] = useState<Record<string, string>>({})
  const [iban, setIban] = useState('')
  const [ibanErr, setIbanErr] = useState<string | null>(null)

  // Promo
  const [promoInput, setPromoInput] = useState('')
  const [promo, setPromo] = useState<{ code: string; discount: number } | null>(null)

  // Processing
  const [processing, setProcessing] = useState(false)

  // Totals
  const monthlyPrice = priceFor(plan, cycle)
  const billedAmount = cycle === 'yearly' ? monthlyPrice * 12 : monthlyPrice
  const totals = useMemo(
    () => computeTotals(billedAmount, { discount: promo?.discount ?? 0 }),
    [billedAmount, promo]
  )

  /* ─── Step navigation ─────────────────────────────────────────────────── */
  const goNext = () => {
    if (step === 'billing') {
      const errs: Record<string, string> = {}
      if (!billing.fullName.trim()) errs.fullName = t('validation.required')
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(billing.email)) errs.email = t('validation.emailInvalid')
      if (!billing.street.trim()) errs.street = t('validation.required')
      if (!postalValid(billing.postal)) errs.postal = t('validation.postalInvalid')
      if (!billing.city.trim()) errs.city = t('validation.required')
      setBillingErr(errs)
      if (Object.keys(errs).length) return
      setStep('payment')
    } else if (step === 'payment') {
      if (method === 'card') {
        const brand = detectCardBrand(card.number)
        const errs: Record<string, string> = {}
        if (!luhnValid(card.number)) errs.number = t('validation.cardNumberInvalid')
        if (!expiryValid(card.expiry)) errs.expiry = t('validation.cardExpiryInvalid')
        if (!cvcValid(card.cvc, brand)) errs.cvc = t('validation.cardCvcDigits', { n: brand.cvcLength })
        if (!card.name.trim()) errs.name = t('validation.cardholderRequired')
        setCardErr(errs)
        if (Object.keys(errs).length) return
      } else if (method === 'sepa') {
        if (!ibanValid(iban)) { setIbanErr(t('validation.ibanInvalid')); return }
        setIbanErr(null)
      }
      setStep('review')
    } else if (step === 'review') {
      submit()
    }
  }

  const goBack = () => {
    if (step === 'payment') setStep('billing')
    else if (step === 'review') setStep('payment')
  }

  const submit = async () => {
    setProcessing(true)
    try {
      // 1) Create payment intent on the backend (server computes the real amount)
      const intent = await api<{
        provider: 'stripe' | 'mock'
        clientSecret: string
        intentId: string
        amountCents: number
        breakdown: { subtotalCents: number; discountCents: number; netCents: number; taxCents: number; totalCents: number }
      }>('/api/billing/checkout/create', {
        method: 'POST',
        body: { planId, cycle, promoCode: promo?.code, currency: 'eur' },
      })

      // 2) Confirm (in mock mode the backend just records the payment).
      //    Real Stripe Elements integration coming in iter 5 — for now we
      //    simulate a successful card auth and send the brand+last4 we got
      //    from the user.
      const brand = detectCardBrand(card.number).name
      const last4 = card.number.replace(/\s/g, '').slice(-4) || '0000'
      const methodMap: Record<PaymentMethod, 'card' | 'apple_pay' | 'google_pay'> = {
        card: 'card', sepa: 'card', paypal: 'card', apple_pay: 'apple_pay', google_pay: 'google_pay',
      }

      await api<{ subscription: unknown; payment: unknown }>('/api/billing/checkout/confirm', {
        method: 'POST',
        body: {
          intentId: intent.intentId,
          planId, cycle,
          mockCard: { brand, last4, method: methodMap[method] ?? 'card' },
        },
      })

      // 3) Pull the fresh subscription from the backend & also update locally
      upgrade(planId, cycle)
      void refreshSubscription()

      setStep('success')
      toast.success(t('toast.paymentSuccess'), t('toast.welcomePlan', { plan: plan.name }))
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : t('toast.paymentFailed')
      toast.error(t('toast.paymentFailed'), msg)
    } finally {
      setProcessing(false)
    }
  }

  const handlePromo = () => {
    const r = applyPromo(billedAmount, promoInput)
    if (r.valid) {
      setPromo({ code: promoInput.trim().toUpperCase(), discount: r.discount })
      toast.success(t('toast.promoApplied'), t('toast.promoDiscount', { amount: r.discount.toFixed(2) }))
      setPromoInput('')
    } else {
      toast.error(t('toast.promoInvalid'))
    }
  }

  return (
    <main className="min-h-screen pt-24 pb-20 md:pb-12">
      <div className="mx-auto max-w-5xl px-5 md:px-8">

        {step !== 'success' && (
          <>
            <Link to="/upgrade" className="inline-flex items-center gap-1 text-xs text-[var(--text-tertiary)] hover:text-[var(--text-primary)] mb-4 transition-colors">
              <ChevronLeft className="h-3 w-3" />
              Zurück zu den Plänen
            </Link>

            {/* Step indicator */}
            <StepIndicator step={step} />
          </>
        )}

        <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-[1fr_360px]">
          {/* Left: forms */}
          <div className="min-w-0">
            <AnimatePresence mode="wait">
              {step === 'billing' && (
                <BillingStep
                  key="billing"
                  value={billing}
                  errors={billingErr}
                  onChange={(k, v) => setBilling(f => ({ ...f, [k]: v }))}
                  onAddressResolved={(r) => {
                    // Auto-fill the structured fields from the geocoded result.
                    // Keep whatever the user already typed in fields the lookup
                    // didn't fill (e.g. company, fullName).
                    setBilling(f => ({
                      ...f,
                      street: [r.address.street, r.address.houseNumber].filter(Boolean).join(' ').trim() || f.street,
                      postal: r.address.postal ?? f.postal,
                      city:   r.address.city ?? f.city,
                      country: (r.address.countryCode ?? f.country.toLowerCase()).toUpperCase(),
                    }))
                    setBillingErr({})
                  }}
                />
              )}
              {step === 'payment' && (
                <PaymentStep
                  key="payment"
                  method={method}
                  setMethod={setMethod}
                  card={card}
                  setCard={setCard}
                  cardErr={cardErr}
                  iban={iban}
                  setIban={setIban}
                  ibanErr={ibanErr}
                  planId={planId as 'plus' | 'pro'}
                  cycle={cycle}
                  promo={promo}
                  paypalConfig={billingConfig?.paypal ?? null}
                  onPaypalSuccess={(info) => {
                    upgrade(planId, cycle)
                    void refreshSubscription()
                    setStep('success')
                    toast.success(t('toast.paymentSuccess'), info.payerEmail ? t('toast.paidAs', { email: info.payerEmail }) : t('toast.welcomePlan', { plan: plan.name }))
                  }}
                  onPaypalError={(msg) => toast.error(t('toast.paypalError'), msg)}
                />
              )}
              {step === 'review' && (
                <ReviewStep
                  key="review"
                  plan={plan}
                  cycle={cycle}
                  billing={billing}
                  method={method}
                  card={card}
                  iban={iban}
                />
              )}
              {step === 'success' && (
                <SuccessStep
                  key="success"
                  plan={plan}
                  email={billing.email}
                  total={totals.total}
                />
              )}
            </AnimatePresence>

            {step !== 'success' && (
              <div className="mt-6 flex items-center justify-between">
                {step !== 'billing' ? (
                  <Button variant="ghost" onClick={goBack} disabled={processing}>Zurück</Button>
                ) : <div />}
                <Button
                  variant="primary"
                  size="lg"
                  loading={processing}
                  iconRight={!processing ? <ArrowRight /> : undefined}
                  onClick={goNext}
                >
                  {step === 'review' ? `${totals.total.toFixed(2).replace('.', ',')} € jetzt bezahlen` : 'Weiter'}
                </Button>
              </div>
            )}
          </div>

          {/* Right: summary sidebar */}
          {step !== 'success' && (
            <OrderSummary
              plan={plan}
              cycle={cycle}
              billedAmount={billedAmount}
              promo={promo}
              totals={totals}
              promoInput={promoInput}
              setPromoInput={setPromoInput}
              onApplyPromo={handlePromo}
              onClearPromo={() => setPromo(null)}
            />
          )}
        </div>
      </div>
    </main>
  )
}

/* ─── Step indicator ─────────────────────────────────────────────────────── */
function StepIndicator({ step }: { step: Step }) {
  const idx = STEPS.findIndex(s => s.id === step)
  return (
    <div className="flex items-center gap-2">
      {STEPS.map((s, i) => {
        const done = i < idx
        const active = i === idx
        return (
          <div key={s.id} className="flex items-center gap-2 flex-1">
            <div
              className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold transition-all ${
                done   ? 'bg-[oklch(0.74_0.18_155)] text-white' :
                active ? 'bg-gradient-to-br from-[oklch(0.55_0.24_252)] to-[oklch(0.65_0.24_295)] text-white shadow-[0_0_16px_oklch(0.65_0.24_252/0.4)]' :
                          'bg-[var(--bg-elev-3)] text-[var(--text-disabled)]'
              }`}
            >
              {done ? <Check className="h-3.5 w-3.5" /> : i + 1}
            </div>
            <span className={`text-xs font-medium ${active ? 'text-[var(--text-primary)]' : 'text-[var(--text-tertiary)]'}`}>
              {s.label}
            </span>
            {i < STEPS.length - 1 && (
              <div className={`flex-1 h-px ${done ? 'bg-[oklch(0.74_0.18_155)]' : 'bg-[var(--border-subtle)]'}`} />
            )}
          </div>
        )
      })}
    </div>
  )
}

/* ─── Billing step ───────────────────────────────────────────────────────── */
function BillingStep({
  value, errors, onChange, onAddressResolved,
}: {
  value: { fullName: string; email: string; company: string; street: string; postal: string; city: string; country: string }
  errors: Record<string, string>
  onChange: (k: keyof typeof value, v: string) => void
  onAddressResolved: (r: GeoResult) => void
}) {
  return (
    <motion.section
      initial={{ opacity: 0, x: 12 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -12 }}
      transition={{ duration: 0.2 }}
      className="rounded-2xl glass p-6"
    >
      <h2 className="text-lg font-bold text-[var(--text-primary)] mb-1">Rechnungsadresse</h2>
      <p className="text-xs text-[var(--text-tertiary)] mb-5">Wir senden die Rechnung an diese Adresse.</p>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input label="Vollständiger Name" leftIcon={<User />} value={value.fullName} onChange={e => onChange('fullName', e.target.value)} error={errors.fullName} />
        <Input label="E-Mail" type="email" leftIcon={<Mail />} value={value.email} onChange={e => onChange('email', e.target.value)} error={errors.email} placeholder="rechnung@beispiel.de" />
      </div>
      <div className="mt-4">
        <Input label="Firma (optional)" value={value.company} onChange={e => onChange('company', e.target.value)} />
      </div>
      <div className="mt-4">
        <AddressAutocomplete
          label="Straße & Hausnummer"
          placeholder="Hauptstraße 12"
          value={value.street}
          onChange={(v) => onChange('street', v)}
          onResolve={onAddressResolved}
          error={errors.street}
          countryCodes={value.country.toLowerCase()}
          autoComplete="street-address"
        />
      </div>
      <div className="mt-4 grid grid-cols-3 gap-4">
        <Input label="PLZ" value={value.postal} onChange={e => onChange('postal', e.target.value)} error={errors.postal} placeholder="80331" />
        <div className="col-span-2">
          <Input label="Stadt" value={value.city} onChange={e => onChange('city', e.target.value)} error={errors.city} placeholder="München" />
        </div>
      </div>
      <div className="mt-4">
        <label className="text-xs font-medium text-[var(--text-secondary)] mb-1.5 block">Land</label>
        <select
          value={value.country}
          onChange={e => onChange('country', e.target.value)}
          className="h-10 w-full rounded-xl border border-[var(--border-default)] glass px-3 text-sm text-[var(--text-primary)] bg-transparent outline-none focus:border-[oklch(0.65_0.24_252/0.6)]"
        >
          <option value="DE">Deutschland</option>
          <option value="AT">Österreich</option>
          <option value="CH">Schweiz</option>
          <option value="FR">Frankreich</option>
        </select>
      </div>
    </motion.section>
  )
}

/* ─── Payment step ───────────────────────────────────────────────────────── */
function PaymentStep({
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

/* ─── Card preview ───────────────────────────────────────────────────────── */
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

/* ─── Review step ────────────────────────────────────────────────────────── */
function ReviewStep({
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

/* ─── Success step ───────────────────────────────────────────────────────── */
function SuccessStep({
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

/* ─── Order summary sidebar ──────────────────────────────────────────────── */
function OrderSummary({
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
