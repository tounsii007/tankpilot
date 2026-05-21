import { useState } from 'react'
import { motion } from 'framer-motion'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Check, X, Sparkles, Crown, ArrowRight, Zap, ShieldCheck } from 'lucide-react'
import { Button, Badge, useToast } from '../components/ui'
import { PLANS, type PlanId, type BillingCycle, yearlySavingsPct, priceFor } from '../billing/plans'
import { useSubscription } from '../billing/SubscriptionContext'
import { AnimatedPrice, ComparePrice } from '../components/billing/AnimatedPrice'
import { useT } from '../i18n/LocaleContext'

const PLAN_ICON: Record<PlanId, typeof Sparkles> = {
  free: ShieldCheck,
  plus: Sparkles,
  pro:  Crown,
}

export default function UpgradePage() {
  const [params] = useSearchParams()
  const initialPlan = (params.get('plan') as PlanId) ?? 'plus'
  const [cycle, setCycle] = useState<BillingCycle>('yearly')
  const navigate = useNavigate()
  const toast = useToast()
  const t = useT()
  const { subscription } = useSubscription()

  const currentPlanId = subscription.planId

  const handleSelect = (planId: PlanId) => {
    if (planId === 'free') {
      toast.info(t('toast.alreadyFree'))
      return
    }
    if (planId === currentPlanId && subscription.cycle === cycle) {
      toast.info(t('toast.alreadyOnPlan'))
      return
    }
    navigate(`/checkout?plan=${planId}&cycle=${cycle}`)
  }

  return (
    <main className="min-h-screen pt-24 pb-20 md:pb-12">
      <div className="mx-auto max-w-6xl px-5 md:px-8">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="mx-auto max-w-2xl text-center"
        >
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[oklch(0.82_0.16_200)] mb-3">Premium</p>
          <h1 className="text-balance text-4xl font-extrabold tracking-tight text-[var(--text-primary)] md:text-5xl">
            Wähle den Plan,<br />
            <span className="gradient-text">der zu dir passt.</span>
          </h1>
          <p className="mt-4 text-[var(--text-secondary)]">
            Mehr Funktionen, mehr Ersparnis, mehr Komfort. Jederzeit kündbar — ohne Kleingedrucktes.
          </p>
        </motion.div>

        {/* Billing-cycle toggle */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="mt-8 flex justify-center"
        >
          <div className="inline-flex items-center gap-1 rounded-2xl border border-[var(--border-default)] glass p-1">
            <CycleButton active={cycle === 'monthly'} onClick={() => setCycle('monthly')}>
              Monatlich
            </CycleButton>
            <CycleButton active={cycle === 'yearly'} onClick={() => setCycle('yearly')}>
              <span>Jährlich</span>
              <Badge variant="success" size="sm" className="ml-1.5">−20 %</Badge>
            </CycleButton>
          </div>
        </motion.div>

        {/* Plan cards */}
        <div className="mt-10 grid grid-cols-1 gap-5 lg:grid-cols-3">
          {PLANS.map((plan, idx) => {
            const Icon = PLAN_ICON[plan.id]
            const isCurrent = plan.id === currentPlanId
            const isHighlighted = plan.id === initialPlan
            const price = priceFor(plan, cycle)
            const savings = yearlySavingsPct(plan)

            return (
              <motion.div
                key={plan.id}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.1 + idx * 0.08 }}
                className={`relative flex flex-col overflow-hidden rounded-3xl border bg-[var(--bg-elev-1)] p-6 transition-all duration-300 ${
                  plan.popular || isHighlighted
                    ? 'border-[oklch(0.65_0.24_252/0.5)] shadow-[0_0_60px_-12px_oklch(0.65_0.24_252/0.4)] scale-[1.02]'
                    : 'border-[var(--border-subtle)]'
                }`}
              >
                {plan.popular && (
                  <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2">
                    <div className="rounded-full bg-gradient-to-r from-[oklch(0.55_0.24_252)] to-[oklch(0.65_0.24_295)] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-white shadow-[0_0_24px_oklch(0.65_0.24_252/0.5)]">
                      <Sparkles className="inline h-2.5 w-2.5 mr-1" />
                      {plan.badge ?? 'Beliebt'}
                    </div>
                  </div>
                )}

                {/* Header */}
                <div className="flex items-start justify-between gap-3 mb-5">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <div
                        className="flex h-8 w-8 items-center justify-center rounded-xl"
                        style={{ background: `color-mix(in oklch, ${plan.accent} 15%, transparent)`, color: plan.accent }}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <h3 className="text-xl font-bold text-[var(--text-primary)]">{plan.name}</h3>
                    </div>
                    <p className="text-sm text-[var(--text-tertiary)]">{plan.tagline}</p>
                  </div>
                  {isCurrent && <Badge variant="brand">Dein Plan</Badge>}
                </div>

                {/* Price */}
                <div className="mb-6">
                  {plan.priceMonthly === 0 ? (
                    <div className="flex items-baseline gap-1">
                      <span className="text-4xl font-extrabold tabular-nums text-[var(--text-primary)]">0 €</span>
                    </div>
                  ) : cycle === 'yearly' ? (
                    <ComparePrice
                      fromCents={Math.round(plan.priceMonthly * 100)}
                      toCents={Math.round(plan.priceYearly * 100)}
                      suffix="/ Monat"
                      showBadge
                    />
                  ) : (
                    <div className="flex items-baseline gap-1">
                      <span className="text-4xl font-extrabold tabular-nums text-[var(--text-primary)]">
                        <AnimatedPrice value={price} />
                      </span>
                      <span className="text-sm text-[var(--text-tertiary)]">/ Monat</span>
                    </div>
                  )}
                  {cycle === 'yearly' && plan.priceMonthly > 0 && (
                    <motion.p
                      key={`${plan.id}-yearly-note`}
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="mt-2 text-xs text-[oklch(0.74_0.18_155)]"
                    >
                      jährlich abgerechnet · {savings}% Ersparnis · spare {((plan.priceMonthly - plan.priceYearly) * 12).toFixed(0)} € / Jahr
                    </motion.p>
                  )}
                  {cycle === 'monthly' && plan.priceMonthly === 0 && (
                    <p className="mt-1 text-xs text-[var(--text-disabled)]">Für immer kostenlos</p>
                  )}
                </div>

                {/* Feature list */}
                <ul className="flex-1 flex flex-col gap-2 mb-6">
                  {plan.features.map(f => (
                    <li key={f.key} className="flex items-start gap-2 text-sm">
                      {f.included !== false ? (
                        <Check className="h-4 w-4 shrink-0 text-[oklch(0.74_0.18_155)] mt-0.5" />
                      ) : (
                        <X className="h-4 w-4 shrink-0 text-[var(--text-disabled)] mt-0.5" />
                      )}
                      <span className={f.included !== false ? 'text-[var(--text-secondary)]' : 'text-[var(--text-disabled)] line-through'}>
                        {f.label}
                        {typeof f.included === 'string' && (
                          <span className="ml-1 text-[var(--text-tertiary)] font-medium">· {f.included}</span>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>

                {/* CTA */}
                <Button
                  variant={plan.popular || isHighlighted ? 'primary' : 'secondary'}
                  size="lg"
                  fullWidth
                  disabled={isCurrent && subscription.cycle === cycle && plan.id !== 'free'}
                  iconRight={!isCurrent ? <ArrowRight /> : undefined}
                  onClick={() => handleSelect(plan.id)}
                >
                  {plan.id === 'free' ? 'Kostenlos bleiben' : isCurrent ? 'Aktueller Plan' : `Auf ${plan.name} upgraden`}
                </Button>
              </motion.div>
            )
          })}
        </div>

        {/* Trust strip */}
        <div className="mt-12 grid grid-cols-1 gap-4 md:grid-cols-3">
          <TrustItem icon={<ShieldCheck />} title="DSGVO-konform" desc="Datenspeicherung in der EU. Volle Kontrolle." />
          <TrustItem icon={<Zap />}         title="Sofort aktiv"  desc="Premium-Funktionen unmittelbar nach Bezahlung." />
          <TrustItem icon={<X />}           title="Jederzeit kündbar" desc="Keine Vertragsbindung. Keine versteckten Kosten." />
        </div>

        {/* FAQ */}
        <div className="mt-16">
          <h2 className="text-center text-2xl font-bold text-[var(--text-primary)] mb-8">Häufige Fragen</h2>
          <div className="mx-auto max-w-3xl space-y-2">
            {FAQ.map((f, i) => (
              <FaqItem key={i} q={f.q} a={f.a} />
            ))}
          </div>
        </div>
      </div>
    </main>
  )
}

function CycleButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`relative inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold transition-all ${
        active
          ? 'bg-gradient-to-r from-[oklch(0.55_0.24_252)] to-[oklch(0.65_0.24_295)] text-white shadow-[0_0_24px_oklch(0.65_0.24_252/0.35)]'
          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
      }`}
    >
      {children}
    </button>
  )
}

function TrustItem({ icon, title, desc }: { icon: React.ReactNode; title: string; desc: string }) {
  return (
    <div className="rounded-2xl glass px-5 py-4">
      <div className="mb-2 flex h-8 w-8 items-center justify-center rounded-lg bg-[oklch(0.65_0.24_252/0.12)] text-[oklch(0.82_0.16_200)] [&_svg]:h-4 [&_svg]:w-4">
        {icon}
      </div>
      <p className="text-sm font-semibold text-[var(--text-primary)]">{title}</p>
      <p className="mt-1 text-xs text-[var(--text-tertiary)]">{desc}</p>
    </div>
  )
}

function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false)
  return (
    <details
      className="group rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elev-1)] open:bg-[var(--bg-elev-2)] transition-colors"
      onToggle={(e) => setOpen((e.currentTarget as HTMLDetailsElement).open)}
    >
      <summary className="flex cursor-pointer items-center justify-between px-5 py-4 text-sm font-medium text-[var(--text-primary)] [&::-webkit-details-marker]:hidden">
        <span>{q}</span>
        <span className={`transition-transform ${open ? 'rotate-45' : ''}`}>+</span>
      </summary>
      <div className="px-5 pb-4 text-sm leading-relaxed text-[var(--text-tertiary)]">{a}</div>
    </details>
  )
}

const FAQ = [
  { q: 'Kann ich jederzeit kündigen?', a: 'Ja. Du kannst dein Abonnement jederzeit über die Einstellungen kündigen. Du behältst deine Premium-Funktionen bis zum Ende des bezahlten Zeitraums.' },
  { q: 'Gibt es eine kostenlose Testphase?', a: 'Plus-Mitgliedschaften haben eine 7-tägige kostenlose Testphase. Du wirst erst nach Ablauf der Testphase belastet — und kannst vorher jederzeit kündigen.' },
  { q: 'Welche Zahlungsmethoden werden akzeptiert?', a: 'Wir akzeptieren Kreditkarten (Visa, Mastercard, Amex), PayPal, SEPA-Lastschrift und Apple/Google Pay.' },
  { q: 'Wie wird die jährliche Abrechnung berechnet?', a: 'Bei jährlicher Zahlung erhältst du 20 % Rabatt auf den Monatspreis. Die Abrechnung erfolgt einmalig für 12 Monate.' },
  { q: 'Kann ich zwischen Plänen wechseln?', a: 'Ja. Upgrades sind sofort wirksam, mit anteiliger Verrechnung. Downgrades treten am Ende der aktuellen Periode in Kraft.' },
]
