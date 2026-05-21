/* Alerts tab — push/email/SMS channels, quiet hours, and per-alert settings.
 * State is synced with /api/notifications/settings via PUT on every toggle. */
import { useState, useEffect } from 'react'
import { Bell, Check, Phone, MapPin, Mail, TrendingDown } from 'lucide-react'
import {
  Card, CardTitle, Button, Toggle, useToast,
} from '../../components/ui'
import { useT } from '../../i18n/LocaleContext'
import { api, ApiError } from '../../api/client'

type NotifKey = 'priceAlert' | 'weeklyReport' | 'savingsTips' | 'nearbyDeals' | 'appUpdates'
type ChannelKey = 'push' | 'email' | 'sms'

interface NotifState {
  enabled: Record<NotifKey, boolean>
  channels: Record<NotifKey, Record<ChannelKey, boolean>>
  quietHours: { enabled: boolean; from: string; to: string }
  priceTarget: number
  priceAlertRadius: number
}

interface ApiNotifSettings {
  priceAlertEnabled: boolean
  weeklyReport: boolean
  savingsTips: boolean
  nearbyDeals: boolean
  appUpdates: boolean
  channels: Record<string, { push: boolean; email: boolean; sms: boolean }>
  quietHours: { enabled: boolean; from: string | null; to: string | null }
}

const DEFAULT_NOTIF: NotifState = {
  enabled: { priceAlert: true, weeklyReport: true, savingsTips: true, nearbyDeals: false, appUpdates: false },
  channels: {
    priceAlert:   { push: true,  email: false, sms: false },
    weeklyReport: { push: false, email: true,  sms: false },
    savingsTips:  { push: true,  email: false, sms: false },
    nearbyDeals:  { push: true,  email: false, sms: false },
    appUpdates:   { push: false, email: true,  sms: false },
  },
  quietHours: { enabled: true, from: '22:00', to: '07:00' },
  priceTarget: 1.75,
  priceAlertRadius: 5,
}

export function AlertsTab() {
  const t = useT()
  const toast = useToast()
  const [state, setState] = useState<NotifState>(DEFAULT_NOTIF)

  useEffect(() => {
    let cancelled = false
    api<{ settings: ApiNotifSettings }>('/api/notifications/settings')
      .then(r => {
        if (cancelled) return
        const s = r.settings
        setState({
          enabled: {
            priceAlert:   s.priceAlertEnabled,
            weeklyReport: s.weeklyReport,
            savingsTips:  s.savingsTips,
            nearbyDeals:  s.nearbyDeals,
            appUpdates:   s.appUpdates,
          },
          channels: {
            priceAlert:   s.channels.priceAlert   ?? DEFAULT_NOTIF.channels.priceAlert,
            weeklyReport: s.channels.weeklyReport ?? DEFAULT_NOTIF.channels.weeklyReport,
            savingsTips:  s.channels.savingsTips  ?? DEFAULT_NOTIF.channels.savingsTips,
            nearbyDeals:  s.channels.nearbyDeals  ?? DEFAULT_NOTIF.channels.nearbyDeals,
            appUpdates:   s.channels.appUpdates   ?? DEFAULT_NOTIF.channels.appUpdates,
          },
          quietHours: {
            enabled: s.quietHours.enabled,
            from:    s.quietHours.from ?? '22:00',
            to:      s.quietHours.to   ?? '07:00',
          },
          priceTarget:      DEFAULT_NOTIF.priceTarget,
          priceAlertRadius: DEFAULT_NOTIF.priceAlertRadius,
        })
      })
      .catch(() => { /* keep defaults */ })
    return () => { cancelled = true }
  }, [])

  const persist = async (next: NotifState) => {
    try {
      await api('/api/notifications/settings', {
        method: 'PUT',
        body: {
          priceAlertEnabled: next.enabled.priceAlert,
          weeklyReport:      next.enabled.weeklyReport,
          savingsTips:       next.enabled.savingsTips,
          nearbyDeals:       next.enabled.nearbyDeals,
          appUpdates:        next.enabled.appUpdates,
          channels:          next.channels,
          quietHours:        next.quietHours,
        },
      })
    } catch (err) {
      toast.error(t('toast.saveFailed'), err instanceof ApiError ? err.message : '')
    }
  }

  const items: { key: NotifKey; label: string; desc: string; icon: React.ReactNode }[] = [
    { key: 'priceAlert',   label: t('settings.alert.price'),   desc: t('settings.alert.priceDesc'),  icon: <TrendingDown /> },
    { key: 'weeklyReport', label: t('settings.alert.weekly'),  desc: t('settings.alert.weeklyDesc'), icon: <Mail /> },
    { key: 'savingsTips',  label: t('settings.alert.tips'),    desc: t('settings.alert.tipsDesc'),   icon: <Bell /> },
    { key: 'nearbyDeals',  label: t('settings.alert.deals'),   desc: t('settings.alert.dealsDesc'),  icon: <MapPin /> },
    { key: 'appUpdates',   label: t('settings.alert.updates'), desc: t('settings.alert.updatesDesc'),icon: <Phone /> },
  ]

  const toggleEnabled = (k: NotifKey) => {
    setState(s => {
      const next = { ...s, enabled: { ...s.enabled, [k]: !s.enabled[k] } }
      void persist(next)
      return next
    })
  }

  const toggleChannel = (k: NotifKey, ch: ChannelKey) => {
    setState(s => {
      const next = {
        ...s,
        channels: { ...s.channels, [k]: { ...s.channels[k], [ch]: !s.channels[k][ch] } },
      }
      void persist(next)
      return next
    })
  }

  const enabledCount = Object.values(state.enabled).filter(Boolean).length

  return (
    <div className="flex flex-col gap-5">
      {/* Summary header */}
      <Card padding="md">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>{t('settings.pushNotifs')}</CardTitle>
            <p className="mt-1 text-xs text-[var(--text-tertiary)]">
              {enabledCount} von {items.length} aktiv · Stille Zeiten {state.quietHours.enabled ? `${state.quietHours.from}–${state.quietHours.to}` : 'aus'}
            </p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => { setState(DEFAULT_NOTIF); toast.info(t('toast.resetDefaults')) }}
          >
            Zurücksetzen
          </Button>
        </div>
      </Card>

      {/* Per-notification settings */}
      <Card padding="none">
        <div className="divide-y divide-[var(--border-subtle)]">
          {items.map(({ key, label, desc, icon }) => {
            const enabled = state.enabled[key]
            const channels = state.channels[key]
            return (
              <div key={key} className={`px-5 py-4 transition-opacity ${!enabled ? 'opacity-60' : ''}`}>
                <div className="flex items-start gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[oklch(0.65_0.24_252/0.1)] text-[oklch(0.82_0.16_200)] [&_svg]:h-4 [&_svg]:w-4">
                    {icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-[var(--text-primary)]">{label}</p>
                    <p className="mt-0.5 text-xs text-[var(--text-tertiary)]">{desc}</p>

                    {/* Channels */}
                    {enabled && (
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text-disabled)]">Kanal:</span>
                        {(['push', 'email', 'sms'] as ChannelKey[]).map(ch => (
                          <button
                            key={ch}
                            onClick={() => toggleChannel(key, ch)}
                            className={`flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-medium transition-all ${
                              channels[ch]
                                ? 'border-[oklch(0.65_0.24_252/0.4)] bg-[oklch(0.65_0.24_252/0.1)] text-[oklch(0.82_0.16_200)]'
                                : 'border-[var(--border-subtle)] text-[var(--text-disabled)] hover:text-[var(--text-secondary)]'
                            }`}
                          >
                            {channels[ch] && <Check className="h-2.5 w-2.5" />}
                            {ch.toUpperCase()}
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Price-alert extra controls */}
                    {key === 'priceAlert' && enabled && (
                      <div className="mt-3 grid grid-cols-2 gap-2">
                        <div>
                          <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text-disabled)] mb-1">Wunschpreis</p>
                          <div className="flex items-center gap-2 rounded-lg border border-[var(--border-default)] glass px-3 h-8">
                            <input
                              type="number"
                              step="0.01"
                              value={state.priceTarget}
                              onChange={e => setState(s => ({ ...s, priceTarget: Number(e.target.value) }))}
                              className="flex-1 bg-transparent text-xs font-semibold tabular-nums text-[var(--text-primary)] outline-none"
                            />
                            <span className="text-[10px] text-[var(--text-disabled)]">€/L</span>
                          </div>
                        </div>
                        <div>
                          <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text-disabled)] mb-1">Radius</p>
                          <div className="flex items-center gap-2 rounded-lg border border-[var(--border-default)] glass px-3 h-8">
                            <input
                              type="range"
                              min={1}
                              max={20}
                              value={state.priceAlertRadius}
                              onChange={e => setState(s => ({ ...s, priceAlertRadius: Number(e.target.value) }))}
                              className="flex-1 h-1 accent-[oklch(0.65_0.24_252)]"
                            />
                            <span className="text-[10px] font-semibold tabular-nums text-[var(--text-primary)] w-10 text-right">{state.priceAlertRadius} km</span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                  <Toggle checked={enabled} onChange={() => toggleEnabled(key)} />
                </div>
              </div>
            )
          })}
        </div>
      </Card>

      {/* Quiet hours */}
      <Card padding="md">
        <div className="flex items-center justify-between mb-3">
          <div>
            <CardTitle>Stille Stunden</CardTitle>
            <p className="mt-1 text-xs text-[var(--text-tertiary)]">In diesem Zeitraum erhältst du keine Push-Nachrichten.</p>
          </div>
          <Toggle
            checked={state.quietHours.enabled}
            onChange={(v) => setState(s => ({ ...s, quietHours: { ...s.quietHours, enabled: v } }))}
          />
        </div>
        {state.quietHours.enabled && (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-[var(--text-secondary)] mb-1.5 block">Von</label>
              <input
                type="time"
                value={state.quietHours.from}
                onChange={e => setState(s => ({ ...s, quietHours: { ...s.quietHours, from: e.target.value } }))}
                className="h-10 w-full rounded-xl border border-[var(--border-default)] glass px-3 text-sm text-[var(--text-primary)] bg-transparent outline-none focus:border-[oklch(0.65_0.24_252/0.6)]"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-[var(--text-secondary)] mb-1.5 block">Bis</label>
              <input
                type="time"
                value={state.quietHours.to}
                onChange={e => setState(s => ({ ...s, quietHours: { ...s.quietHours, to: e.target.value } }))}
                className="h-10 w-full rounded-xl border border-[var(--border-default)] glass px-3 text-sm text-[var(--text-primary)] bg-transparent outline-none focus:border-[oklch(0.65_0.24_252/0.6)]"
              />
            </div>
          </div>
        )}
      </Card>

      <div className="flex justify-end">
        <Button variant="primary" icon={<Check />} onClick={() => toast.success(t('settings.toastSaved'), `${enabledCount} aktive Benachrichtigungen`)}>
          {t('common.save')}
        </Button>
      </div>
    </div>
  )
}
