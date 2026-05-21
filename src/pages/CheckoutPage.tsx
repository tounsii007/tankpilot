import { useState, useEffect, useMemo } from 'react'
import { useNavigate, useSearchParams, Link } from 'react-router-dom'
import { AnimatePresence } from 'framer-motion'
import { ChevronLeft, ArrowRight } from 'lucide-react'
import { Button, useToast } from '../components/ui'
import { useT } from '../i18n/LocaleContext'
import {
  getPlan, priceFor, type PlanId, type BillingCycle,
} from '../billing/plans'
import { useSubscription } from '../billing/SubscriptionContext'
import { useAuth } from '../contexts/AuthContext'
import { api, ApiError } from '../api/client'
import { useBillingConfig } from '../hooks/useBillingConfig'
import {
  detectCardBrand, luhnValid, expiryValid,
  cvcValid, ibanValid, postalValid, computeTotals, applyPromo,
  type PaymentMethod,
} from '../billing/payment'
import { StepIndicator, type Step } from './checkout/StepIndicator'
import { BillingStep } from './checkout/BillingStep'
import { PaymentStep } from './checkout/PaymentStep'
import { ReviewStep } from './checkout/ReviewStep'
import { SuccessStep } from './checkout/SuccessStep'
import { OrderSummary } from './checkout/OrderSummary'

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
