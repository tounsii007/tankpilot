/* Billing tab — surfaces the current plan + renewal/cancellation state
 * from SubscriptionContext and links into /upgrade and /subscription. */
import { Check, ChevronRight } from 'lucide-react'
import {
  Card, CardTitle, CardContent, Button,
} from '../../components/ui'
import { useNavigate } from 'react-router-dom'
import { useT } from '../../i18n/LocaleContext'
import { useSubscription } from '../../billing/SubscriptionContext'
import { getPlan } from '../../billing/plans'
import { PlanBadge } from '../../components/billing/PlanBadge'

export function BillingTab() {
  const t = useT()
  const navigate = useNavigate()
  const { subscription } = useSubscription()
  const plan = getPlan(subscription.planId)
  const isPaid = subscription.planId !== 'free'

  const renewsDate = subscription.renewsAt
    ? new Date(subscription.renewsAt).toLocaleDateString('de-DE', { day: '2-digit', month: 'long', year: 'numeric' })
    : null

  return (
    <div className="flex flex-col gap-5">
      <Card padding="md">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-tertiary)] mb-2">{t('settings.currentPlan')}</p>
            <div className="flex items-center gap-3">
              <PlanBadge plan={subscription.planId} />
              <span className="text-2xl font-bold text-[var(--text-primary)]">{plan.name}</span>
            </div>
            <p className="mt-1 text-sm text-[var(--text-tertiary)]">{plan.tagline}</p>
          </div>
          {isPaid && (
            <div className="text-right">
              <p className="text-2xl font-extrabold text-[var(--text-primary)]">
                {(subscription.cycle === 'monthly' ? plan.priceMonthly : plan.priceYearly).toFixed(2).replace('.', ',')} €
              </p>
              <p className="text-xs text-[var(--text-tertiary)]">
                {subscription.cycle === 'monthly' ? '/ Monat' : '/ Monat · jährlich'}
              </p>
            </div>
          )}
        </div>

        {isPaid && renewsDate && (
          <div className="mt-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elev-2)] px-4 py-3">
            {subscription.cancelledAt ? (
              <p className="text-xs text-[oklch(0.82_0.17_80)]">
                <strong>Gekündigt.</strong> Dein Plan läuft am {renewsDate} aus. Du behältst alle Funktionen bis dahin.
              </p>
            ) : (
              <p className="text-xs text-[var(--text-tertiary)]">
                Nächste Abrechnung: <span className="font-semibold text-[var(--text-secondary)]">{renewsDate}</span>
              </p>
            )}
          </div>
        )}

        {!isPaid && (
          <p className="mt-4 text-sm text-[var(--text-tertiary)]">{t('settings.planBlurb')}</p>
        )}

        <div className="mt-5 flex items-center gap-2">
          {isPaid ? (
            <>
              <Button variant="secondary" onClick={() => navigate('/upgrade')}>Plan ändern</Button>
              <Button variant="ghost" onClick={() => navigate('/subscription')}>Rechnungen ansehen</Button>
            </>
          ) : (
            <Button variant="primary" fullWidth iconRight={<ChevronRight />} onClick={() => navigate('/upgrade')}>
              {t('settings.upgrade')}
            </Button>
          )}
        </div>
      </Card>

      {/* Feature comparison preview */}
      {!isPaid && (
        <Card padding="md">
          <CardTitle>Mit Plus bekommst du …</CardTitle>
          <CardContent>
            <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {getPlan('plus').features.filter(f => f.included !== false).slice(0, 6).map(f => (
                <li key={f.key} className="flex items-start gap-2 text-sm text-[var(--text-secondary)]">
                  <Check className="h-4 w-4 shrink-0 text-[oklch(0.74_0.18_155)] mt-0.5" />
                  <span>{f.label}{typeof f.included === 'string' && <span className="text-[var(--text-tertiary)]"> · {f.included}</span>}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
