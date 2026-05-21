import { useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  CreditCard, Calendar, Receipt, Download, RefreshCw, AlertCircle,
  Check, X, Plus, Trash2, FileText, Star,
} from 'lucide-react'
import { Card, CardTitle, CardContent, Button, Badge, Modal, Input, useToast } from '../components/ui'
import { useSubscription } from '../billing/SubscriptionContext'
import { getPlan } from '../billing/plans'
import { generateMockInvoices, DEFAULT_PAYMENT_METHODS, type Invoice, type PaymentMethodStored } from '../billing/invoices'
import { PlanBadge } from '../components/billing/PlanBadge'
import { useT } from '../i18n/LocaleContext'
import {
  formatCardNumber, detectCardBrand, luhnValid, formatExpiry, expiryValid, cvcValid,
} from '../billing/payment'

export default function SubscriptionPage() {
  const navigate = useNavigate()
  const toast = useToast()
  const t = useT()
  const { subscription, cancel, reactivate, downgrade } = useSubscription()
  const plan = getPlan(subscription.planId)

  const [paymentMethods, setPaymentMethods] = useState<PaymentMethodStored[]>(DEFAULT_PAYMENT_METHODS)
  const [addCardOpen, setAddCardOpen] = useState(false)
  const [cancelOpen, setCancelOpen] = useState(false)
  const [cancelReason, setCancelReason] = useState('')
  const [cancelFeedback, setCancelFeedback] = useState('')

  const invoices = useMemo(() => generateMockInvoices(subscription.planId, 6), [subscription.planId])

  const renewsDate = subscription.renewsAt
    ? new Date(subscription.renewsAt).toLocaleDateString('de-DE', { day: '2-digit', month: 'long', year: 'numeric' })
    : null

  const monthlyPrice = subscription.cycle === 'monthly' ? plan.priceMonthly : plan.priceYearly
  const monthsLeftUntilRenew = subscription.renewsAt
    ? Math.max(0, Math.ceil((new Date(subscription.renewsAt).getTime() - Date.now()) / (30 * 24 * 3600 * 1000)))
    : 0

  /* ─── Free plan view ───────────────────────────────────────────────────── */
  if (subscription.planId === 'free') {
    return (
      <main className="min-h-screen pt-24 pb-20 md:pb-12">
        <div className="mx-auto max-w-3xl px-5 md:px-8 text-center">
          <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-[oklch(0.55_0.24_252)] to-[oklch(0.68_0.27_340)] shadow-[0_0_32px_oklch(0.65_0.24_252/0.4)]">
            <Star className="h-8 w-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-[var(--text-primary)] mb-2">Du nutzt aktuell den Free-Plan</h1>
          <p className="text-[var(--text-tertiary)] max-w-lg mx-auto mb-8">
            Schalte erweiterte Statistiken, KI-Preisvorhersagen und unbegrenzte Preisalarme frei — ab 4,99 €/Monat.
          </p>
          <Button variant="primary" size="xl" onClick={() => navigate('/upgrade')}>
            Pläne ansehen
          </Button>
        </div>
      </main>
    )
  }

  /* ─── Paid plan view ───────────────────────────────────────────────────── */
  const handleCancel = () => {
    cancel()
    setCancelOpen(false)
    setCancelReason('')
    setCancelFeedback('')
    toast.warning(t('toast.subCancelled'), t('toast.subCancelledBody', { date: renewsDate ?? '—' }))
  }

  const setDefaultMethod = (id: string) => {
    setPaymentMethods(list => list.map(m => ({ ...m, isDefault: m.id === id })))
    toast.success(t('toast.defaultPaymentUpdated'))
  }

  const removeMethod = (id: string) => {
    setPaymentMethods(list => list.filter(m => m.id !== id))
    toast.warning(t('toast.paymentRemoved'))
  }

  return (
    <main className="min-h-screen pt-24 pb-20 md:pb-12">
      <div className="mx-auto max-w-5xl px-5 md:px-8">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">Abonnement</h1>
          <p className="mt-1 text-sm text-[var(--text-tertiary)]">Verwalte dein Abo, Zahlungsmethoden und Rechnungen.</p>
        </div>

        {/* Cancellation banner */}
        {subscription.cancelledAt && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-6 flex items-start gap-3 rounded-2xl border border-[oklch(0.82_0.17_80/0.3)] bg-[oklch(0.82_0.17_80/0.08)] px-5 py-4"
          >
            <AlertCircle className="h-5 w-5 shrink-0 text-[oklch(0.82_0.17_80)] mt-0.5" />
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-[var(--text-primary)]">Dein Abonnement wurde gekündigt</p>
              <p className="mt-0.5 text-sm text-[var(--text-secondary)]">
                Du behältst alle {plan.name}-Funktionen bis zum <strong>{renewsDate}</strong>.
                Danach wechselt dein Konto automatisch auf Free.
              </p>
            </div>
            <Button variant="secondary" size="sm" onClick={() => { reactivate(); toast.success(t('toast.subReactivated')) }}>
              Reaktivieren
            </Button>
          </motion.div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Plan card */}
          <Card padding="md" className="lg:col-span-2">
            <div className="flex items-start justify-between gap-4 mb-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-tertiary)] mb-2">Aktueller Plan</p>
                <div className="flex items-center gap-3">
                  <PlanBadge plan={subscription.planId} />
                  <h2 className="text-3xl font-extrabold text-[var(--text-primary)]">{plan.name}</h2>
                </div>
                <p className="mt-1 text-sm text-[var(--text-tertiary)]">{plan.tagline}</p>
              </div>

              <div className="text-right">
                <p className="text-3xl font-extrabold tabular-nums text-[var(--text-primary)]">
                  {monthlyPrice.toFixed(2).replace('.', ',')} €
                </p>
                <p className="text-xs text-[var(--text-tertiary)]">
                  / Monat {subscription.cycle === 'yearly' && '· jährlich'}
                </p>
              </div>
            </div>

            {/* Renewal info */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 mb-5">
              <Stat icon={<Calendar />} label="Nächste Abrechnung" value={renewsDate ?? '—'} />
              <Stat icon={<RefreshCw />} label="Abrechnungs-Zyklus" value={subscription.cycle === 'monthly' ? 'Monatlich' : 'Jährlich'} />
              <Stat icon={<Receipt />} label="Verbleibend" value={`${monthsLeftUntilRenew} Mon.`} />
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-subtle)] pt-4">
              <Button variant="primary" onClick={() => navigate('/upgrade')}>Plan ändern</Button>
              <Button variant="secondary" onClick={() => downgrade()}>Auf Free wechseln</Button>
              {!subscription.cancelledAt && (
                <Button variant="ghost" className="ml-auto text-[oklch(0.65_0.24_25)]" onClick={() => setCancelOpen(true)}>
                  Abonnement kündigen
                </Button>
              )}
            </div>
          </Card>

          {/* Quick stats sidebar */}
          <Card padding="md">
            <CardTitle>Dein Premium</CardTitle>
            <CardContent>
              <div className="space-y-3">
                <PerkLine icon={<Check className="text-[oklch(0.74_0.18_155)]" />} label="Werbefrei" />
                <PerkLine icon={<Check className="text-[oklch(0.74_0.18_155)]" />} label="KI-Vorhersagen" />
                <PerkLine icon={<Check className="text-[oklch(0.74_0.18_155)]" />} label="Unbegrenzte Alarme" />
                <PerkLine icon={<Check className="text-[oklch(0.74_0.18_155)]" />} label="CSV-Export" />
                {subscription.planId === 'pro' && (
                  <>
                    <PerkLine icon={<Check className="text-[oklch(0.74_0.18_155)]" />} label="Priority-Support" />
                    <PerkLine icon={<Check className="text-[oklch(0.74_0.18_155)]" />} label="API-Zugriff" />
                  </>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Payment methods */}
        <section className="mt-8">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-lg font-bold text-[var(--text-primary)]">Zahlungsmethoden</h3>
              <p className="text-xs text-[var(--text-tertiary)]">Wähle, womit dein Abonnement bezahlt werden soll.</p>
            </div>
            <Button variant="secondary" size="sm" icon={<Plus />} onClick={() => setAddCardOpen(true)}>
              Hinzufügen
            </Button>
          </div>

          <div className="space-y-2.5">
            <AnimatePresence>
              {paymentMethods.map(method => (
                <motion.div
                  key={method.id}
                  layout
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.97 }}
                  className={`flex items-center gap-4 rounded-2xl border px-5 py-4 transition-all ${
                    method.isDefault ? 'border-[oklch(0.65_0.24_252/0.4)] bg-[oklch(0.65_0.24_252/0.05)]' : 'border-[var(--border-subtle)] bg-[var(--bg-elev-1)]'
                  }`}
                >
                  <div className="flex h-9 w-12 items-center justify-center rounded-md bg-[var(--bg-elev-3)]">
                    <CreditCard className="h-4 w-4 text-[var(--text-secondary)]" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-[var(--text-primary)] font-mono">{method.label}</p>
                      {method.isDefault && <Badge variant="brand" size="sm">Standard</Badge>}
                    </div>
                    <p className="text-xs text-[var(--text-tertiary)]">
                      {method.expiry && `Ablauf ${method.expiry} · `}
                      Hinzugefügt am {new Date(method.addedAt).toLocaleDateString('de-DE')}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    {!method.isDefault && (
                      <Button variant="ghost" size="sm" onClick={() => setDefaultMethod(method.id)}>
                        Als Standard
                      </Button>
                    )}
                    <button
                      onClick={() => removeMethod(method.id)}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-disabled)] hover:bg-[oklch(0.65_0.24_25/0.1)] hover:text-[oklch(0.65_0.24_25)] transition-all"
                      aria-label="Entfernen"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </section>

        {/* Invoices */}
        <section className="mt-8">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-lg font-bold text-[var(--text-primary)]">Rechnungen</h3>
              <p className="text-xs text-[var(--text-tertiary)]">Die letzten {invoices.length} Rechnungen.</p>
            </div>
            <Button variant="ghost" size="sm" icon={<Download />} onClick={() => toast.info(t('toast.zipAll'))}>
              Alle exportieren
            </Button>
          </div>

          <Card padding="none">
            <div className="divide-y divide-[var(--border-subtle)]">
              {invoices.map(inv => <InvoiceRow key={inv.id} invoice={inv} />)}
            </div>
          </Card>
        </section>
      </div>

      {/* Add card modal */}
      <AddCardModal
        open={addCardOpen}
        onClose={() => setAddCardOpen(false)}
        onSave={(label, expiry) => {
          const id = `pm_${Date.now()}`
          setPaymentMethods(list => [...list, {
            id, type: 'card', label, expiry, isDefault: list.length === 0,
            addedAt: new Date().toISOString(),
          }])
          setAddCardOpen(false)
          toast.success(t('toast.cardAdded'), label)
        }}
      />

      {/* Cancel modal */}
      <Modal
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        title="Bist du sicher?"
        description={`Du verlierst alle ${plan.name}-Funktionen am Ende der aktuellen Periode (${renewsDate}).`}
        size="md"
      >
        <div className="flex flex-col gap-4">
          <div className="rounded-xl border border-[oklch(0.82_0.17_80/0.3)] bg-[oklch(0.82_0.17_80/0.08)] px-4 py-3">
            <p className="text-sm text-[var(--text-secondary)]">
              <strong className="text-[oklch(0.82_0.17_80)]">Was du verlierst:</strong>
            </p>
            <ul className="mt-2 space-y-1 text-xs text-[var(--text-tertiary)]">
              <li className="flex items-center gap-1.5"><X className="h-3 w-3 text-[oklch(0.65_0.24_25)]" /> Unbegrenzte Preisalarme (zurück auf 3)</li>
              <li className="flex items-center gap-1.5"><X className="h-3 w-3 text-[oklch(0.65_0.24_25)]" /> KI-Preisvorhersagen</li>
              <li className="flex items-center gap-1.5"><X className="h-3 w-3 text-[oklch(0.65_0.24_25)]" /> Werbefreiheit</li>
              <li className="flex items-center gap-1.5"><X className="h-3 w-3 text-[oklch(0.65_0.24_25)]" /> CSV-Export</li>
            </ul>
          </div>

          <div>
            <label className="text-xs font-medium text-[var(--text-secondary)] mb-1.5 block">Warum kündigst du? (optional)</label>
            <select
              value={cancelReason}
              onChange={e => setCancelReason(e.target.value)}
              className="h-10 w-full rounded-xl border border-[var(--border-default)] glass px-3 text-sm text-[var(--text-primary)] bg-transparent outline-none focus:border-[oklch(0.65_0.24_252/0.6)]"
            >
              <option value="">Bitte wählen…</option>
              <option value="too_expensive">Zu teuer</option>
              <option value="not_using">Nutze ich kaum</option>
              <option value="missing_features">Es fehlen Funktionen</option>
              <option value="found_alternative">Habe eine Alternative gefunden</option>
              <option value="other">Sonstiges</option>
            </select>
          </div>

          <Input
            label="Feedback (optional)"
            value={cancelFeedback}
            onChange={e => setCancelFeedback(e.target.value)}
            placeholder="Hilf uns besser zu werden…"
          />

          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
            <Button variant="ghost" onClick={() => setCancelOpen(false)}>Doch behalten</Button>
            <Button variant="danger" onClick={handleCancel}>Kündigen</Button>
          </div>
        </div>
      </Modal>
    </main>
  )
}

/* ─── Sub-components ─────────────────────────────────────────────────────── */
function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elev-2)] px-4 py-3">
      <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--text-tertiary)]">
        <span className="[&_svg]:h-3 [&_svg]:w-3">{icon}</span>
        {label}
      </p>
      <p className="mt-1 text-sm font-bold tabular-nums text-[var(--text-primary)]">{value}</p>
    </div>
  )
}

function PerkLine({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <div className="flex items-center gap-2 text-sm text-[var(--text-secondary)]">
      <span className="[&_svg]:h-3.5 [&_svg]:w-3.5">{icon}</span>
      {label}
    </div>
  )
}

function InvoiceRow({ invoice }: { invoice: Invoice }) {
  const toast = useToast()
  const t = useT()
  return (
    <div className="flex items-center gap-4 px-5 py-4">
      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--bg-elev-3)] text-[var(--text-secondary)]">
        <FileText className="h-4 w-4" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <p className="text-sm font-semibold text-[var(--text-primary)]">{invoice.description}</p>
          {invoice.status === 'paid'    && <Badge variant="success" size="sm" dot>Bezahlt</Badge>}
          {invoice.status === 'pending' && <Badge variant="warning" size="sm" dot>Ausstehend</Badge>}
          {invoice.status === 'failed'  && <Badge variant="danger"  size="sm" dot>Fehlgeschlagen</Badge>}
        </div>
        <p className="text-xs text-[var(--text-tertiary)] font-mono">
          {invoice.number} · {new Date(invoice.date).toLocaleDateString('de-DE')} · {invoice.paymentMethod}
        </p>
      </div>
      <div className="text-right">
        <p className="font-semibold text-[var(--text-primary)] tabular-nums">
          {invoice.amountTotal.toFixed(2).replace('.', ',')} €
        </p>
        <button
          onClick={() => toast.info(t('toast.invoiceDownload'), invoice.number)}
          className="text-xs text-[oklch(0.82_0.16_200)] hover:underline"
        >
          PDF
        </button>
      </div>
    </div>
  )
}

/* ─── Add card modal ─────────────────────────────────────────────────────── */
function AddCardModal({ open, onClose, onSave }: {
  open: boolean
  onClose: () => void
  onSave: (label: string, expiry: string) => void
}) {
  const [number, setNumber] = useState('')
  const [expiry, setExpiry] = useState('')
  const [cvc, setCvc] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})

  const brand = detectCardBrand(number)

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const errs: Record<string, string> = {}
    if (!luhnValid(number)) errs.number = 'Ungültige Kartennummer'
    if (!expiryValid(expiry)) errs.expiry = 'Ungültiges Ablaufdatum'
    if (!cvcValid(cvc, brand)) errs.cvc = `${brand.cvcLength}-stelliger Code`
    setErrors(errs)
    if (Object.keys(errs).length) return

    const last4 = number.replace(/\s/g, '').slice(-4)
    const label = `${brand.name === 'unknown' ? 'Karte' : brand.name.toUpperCase()} •••• ${last4}`
    onSave(label, expiry)
    setNumber(''); setExpiry(''); setCvc(''); setErrors({})
  }

  return (
    <Modal open={open} onClose={onClose} title="Karte hinzufügen" size="md">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Input
          label="Kartennummer"
          value={number}
          onChange={e => setNumber(formatCardNumber(e.target.value))}
          placeholder="4242 4242 4242 4242"
          leftIcon={<CreditCard />}
          error={errors.number}
        />
        <div className="grid grid-cols-2 gap-3">
          <Input
            label="Ablauf"
            value={expiry}
            onChange={e => setExpiry(formatExpiry(e.target.value))}
            placeholder="12/28"
            error={errors.expiry}
          />
          <Input
            label="CVC"
            value={cvc}
            onChange={e => setCvc(e.target.value.replace(/\D/g, '').slice(0, brand.cvcLength))}
            placeholder={brand.cvcLength === 4 ? '1234' : '123'}
            error={errors.cvc}
            maxLength={brand.cvcLength}
          />
        </div>
        <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
          <Button type="button" variant="ghost" onClick={onClose}>Abbrechen</Button>
          <Button type="submit" variant="primary">Karte speichern</Button>
        </div>
      </form>
    </Modal>
  )
}
