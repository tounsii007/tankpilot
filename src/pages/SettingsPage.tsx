import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import {
  User, Bell, Shield, Palette, Car, Globe, CreditCard, LogOut,
  ChevronRight, Check, Sun, Moon, Monitor, Phone, MapPin,
  Mail, ShieldCheck, AlertCircle, Plus, Pencil, Trash2, Gauge,
  TrendingDown, Fuel as FuelIcon,
} from 'lucide-react'
import {
  Card, CardTitle, CardContent, Button, Input, Select, Toggle, Badge, useToast,
  FlagIcon, LanguageSelect, FancySelect, CurrencyIcon, UnitIcon, Spinner,
  type FancyOption,
} from '../components/ui'
import { useNavigate } from 'react-router-dom'
import { useTheme } from '../contexts/ThemeContext'
import { useLocale, useT, type Locale } from '../i18n/LocaleContext'
import { AvatarUpload } from '../components/settings/AvatarUpload'
import { AddressAutocomplete } from '../components/ui/AddressAutocomplete'
import { VehicleEditModal, type Vehicle } from '../components/settings/VehicleEditModal'
import { api, ApiError } from '../api/client'
import { parseUserAgent, maskIp, relativeTime } from '../lib/userAgent'
import { useAuth } from '../contexts/AuthContext'
import { useSubscription } from '../billing/SubscriptionContext'
import { getPlan } from '../billing/plans'
import { PlanBadge } from '../components/billing/PlanBadge'

const FUEL_TYPES = ['E10', 'E5', 'Super Plus', 'Diesel', 'Autogas', 'Strom']

/* ─── Profile tab — rich form with dirty-tracking, validation, verification ── */
interface ApiProfile {
  id: string
  email: string
  emailVerified: boolean
  fullName: string | null
  avatarUrl: string | null
  phone: string | null
  phoneVerified: boolean
  bio: string | null
  postal: string | null
  preferredFuel: string | null
  oauthProvider: 'google' | null
}

const EMPTY_FORM = {
  name: '', email: '', phone: '', bio: '', postal: '',
  fuel: 'E10', avatar: null as string | null,
  emailVerified: false, phoneVerified: false,
}

function profileToForm(p: ApiProfile): typeof EMPTY_FORM {
  return {
    name:    p.fullName ?? '',
    email:   p.email ?? '',
    phone:   p.phone ?? '',
    bio:     p.bio ?? '',
    postal:  p.postal ?? '',
    fuel:    p.preferredFuel ?? 'E10',
    avatar:  p.avatarUrl,
    emailVerified: p.emailVerified,
    phoneVerified: p.phoneVerified,
  }
}

function ProfileTab() {
  const t = useT()
  const toast = useToast()
  const { refresh: refreshAuth } = useAuth()
  const [form, setForm] = useState(EMPTY_FORM)
  const [original, setOriginal] = useState(EMPTY_FORM)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [loading, setLoading] = useState(true)
  const dirty = JSON.stringify(form) !== JSON.stringify(original)

  // Load profile from API on mount
  useEffect(() => {
    let cancelled = false
    api<{ profile: ApiProfile }>('/api/user/profile')
      .then(r => {
        if (cancelled) return
        const f = profileToForm(r.profile)
        setForm(f); setOriginal(f); setLoading(false)
      })
      .catch(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [])

  const update = <K extends keyof typeof form>(k: K, v: typeof form[K]) => {
    setForm(f => ({ ...f, [k]: v }))
    if (errors[k as string]) setErrors(e => { const { [k as string]: _, ...rest } = e; void _; return rest })
  }

  const validate = () => {
    const e: Record<string, string> = {}
    if (!form.name.trim()) e.name = t('validation.required')
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) e.email = t('validation.emailInvalid')
    if (form.phone && !/^[+\d\s()-]{6,}$/.test(form.phone)) e.phone = t('validation.phoneInvalid')
    if (form.bio.length > 160) e.bio = `${form.bio.length}/160`
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const save = async () => {
    if (!validate()) {
      toast.error(t('validation.fixFields'))
      return
    }
    setSaving(true)
    try {
      const body: Record<string, unknown> = {
        fullName: form.name,
        phone:    form.phone || null,
        bio:      form.bio || null,
        postal:   form.postal || null,
        preferredFuel: form.fuel,
        avatarUrl: form.avatar,
      }
      // Only send email if it actually changed
      if (form.email && form.email !== original.email) body.email = form.email

      const result = await api<{ profile: ApiProfile }>('/api/user/profile', {
        method: 'PATCH', body,
      })
      const next = profileToForm(result.profile)
      setForm(next); setOriginal(next)
      void refreshAuth()  // sync banner if email changed
      toast.success(t('settings.toastSaved'), t('settings.toastSavedDesc'))
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : t('toast.saveFailed')
      toast.error(t('toast.error'), msg)
    } finally {
      setSaving(false)
    }
  }

  const reset = () => { setForm(original); setErrors({}) }

  if (loading) {
    return (
      <Card padding="md">
        <div className="flex items-center justify-center py-12">
          <Spinner size="md" />
        </div>
      </Card>
    )
  }

  const completion = [
    form.name, form.email, form.phone, form.bio, form.postal, form.avatar,
  ].filter(Boolean).length
  const completionPct = Math.round((completion / 6) * 100)

  return (
    <div className="flex flex-col gap-5">
      {/* Identity card */}
      <Card padding="md">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <AvatarUpload
            name={form.name}
            src={form.avatar}
            onChange={(url) => update('avatar', url)}
          />
          <div className="flex-1">
            <p className="text-lg font-bold text-[var(--text-primary)]">{form.name}</p>
            <p className="text-xs text-[var(--text-tertiary)]">{t('settings.memberSince')}</p>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {form.emailVerified
                ? <Badge variant="success" dot><ShieldCheck className="h-2.5 w-2.5 mr-0.5" />E-Mail verifiziert</Badge>
                : <Badge variant="warning" dot>E-Mail unbestätigt</Badge>}
              {form.phoneVerified
                ? <Badge variant="success" dot>Telefon verifiziert</Badge>
                : <Badge variant="warning" dot><AlertCircle className="h-2.5 w-2.5 mr-0.5" />Telefon unbestätigt</Badge>}
            </div>
          </div>

          <div className="w-full sm:w-44">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text-tertiary)]">Profil vollständig</span>
              <span className="text-xs font-bold tabular-nums text-[oklch(0.82_0.16_200)]">{completionPct}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-elev-3)]">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${completionPct}%` }}
                transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
                className="h-full rounded-full bg-gradient-to-r from-[oklch(0.82_0.16_200)] via-[oklch(0.65_0.24_252)] to-[oklch(0.68_0.27_340)]"
              />
            </div>
          </div>
        </div>
      </Card>

      {/* Personal data */}
      <Card padding="md">
        <CardTitle>{t('settings.personalData')}</CardTitle>
        <CardContent>
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input label={t('auth.fullName')} leftIcon={<User />} value={form.name} onChange={e => update('name', e.target.value)} error={errors.name} />
              <Input label={t('auth.email')} type="email" leftIcon={<Mail />} value={form.email} onChange={e => update('email', e.target.value)} error={errors.email}
                rightIcon={form.emailVerified ? <ShieldCheck className="text-[oklch(0.74_0.18_155)]" /> : undefined}
              />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input label="Telefon (optional)" leftIcon={<Phone />} value={form.phone} onChange={e => update('phone', e.target.value)} error={errors.phone}
                hint={!form.phoneVerified && form.phone ? 'Bestätigungs-SMS ausstehend' : undefined}
              />
              <AddressAutocomplete
                label={t('settings.homePostal')}
                placeholder="80331 München"
                value={form.postal}
                onChange={(v) => update('postal', v)}
                onResolve={(r) => {
                  // Use the most specific address line we have: "PLZ Stadt"
                  // (matches the field's existing semantics — "Heimatort / PLZ")
                  const postal = r.address.postal ?? ''
                  const city   = r.address.city ?? ''
                  const next   = [postal, city].filter(Boolean).join(' ').trim() || r.label
                  update('postal', next)
                }}
                countryCodes="de,at,ch"
                autoComplete="postal-code"
              />
            </div>
            <Input
              label={t('settings.bioLabel')}
              value={form.bio}
              onChange={e => update('bio', e.target.value)}
              error={errors.bio}
              hint={!errors.bio ? `${form.bio.length}/160 Zeichen` : undefined}
              maxLength={200}
            />
            <Select label={t('settings.preferredFuel')} value={form.fuel} onChange={e => update('fuel', e.target.value)}>
              {FUEL_TYPES.map(f => <option key={f}>{f}</option>)}
            </Select>

            <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-4">
              <div className="text-xs text-[var(--text-tertiary)]">
                {dirty ? (
                  <span className="flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-[oklch(0.82_0.17_80)] animate-pulse" />
                    Ungespeicherte Änderungen
                  </span>
                ) : (
                  <span className="text-[var(--text-disabled)]">Alle Änderungen gespeichert</span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <Button variant="ghost" disabled={!dirty || saving} onClick={reset}>Zurücksetzen</Button>
                <Button variant="primary" loading={saving} disabled={!dirty} icon={!saving ? <Check /> : undefined} onClick={save}>
                  {t('common.save')}
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

/* ─── Vehicles tab — backed by /api/user/vehicles ─────────────────────────── */
function VehiclesTab() {
  const t = useT()
  const toast = useToast()
  const [vehicles, setVehicles] = useState<Vehicle[]>([])
  const [loading, setLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Vehicle | null>(null)

  useEffect(() => {
    let cancelled = false
    api<{ vehicles: Vehicle[] }>('/api/user/vehicles')
      .then(r => {
        if (!cancelled) {
          setVehicles(r.vehicles)
          setLoading(false)
        }
      })
      .catch(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [])

  const open = (v: Vehicle | null) => { setEditing(v); setModalOpen(true) }
  const close = () => { setModalOpen(false); setEditing(null) }

  const save = async (v: Vehicle) => {
    try {
      // VehicleEditModal generates client-side IDs like 'v_<timestamp>' for new
      // vehicles — treat anything matching that pattern as "new"
      const isNew = v.id.startsWith('v_') || !vehicles.find(x => x.id === v.id)
      const body = {
        icon: v.icon, name: v.name, brand: v.brand, model: v.model,
        year: v.year, plate: v.plate || null, fuel: v.fuel,
        tankSize: v.tankSize, avgConsumption: v.avgConsumption, color: v.color,
      }
      if (isNew) {
        const result = await api<{ vehicle: Vehicle }>('/api/user/vehicles', { method: 'POST', body })
        setVehicles(list => [...list, result.vehicle])
        toast.success(t('toast.vehicleAdded'), result.vehicle.name)
      } else {
        const result = await api<{ vehicle: Vehicle }>(`/api/user/vehicles/${v.id}`, { method: 'PATCH', body })
        setVehicles(list => list.map(x => x.id === v.id ? result.vehicle : x))
        toast.success(t('toast.vehicleUpdated'), result.vehicle.name)
      }
      close()
    } catch (err) {
      toast.error(t('toast.saveFailed'), err instanceof ApiError ? err.message : '')
    }
  }

  const del = async (id: string) => {
    const v = vehicles.find(x => x.id === id)
    try {
      // Only call API for server-persisted IDs (not client-side draft IDs)
      if (!id.startsWith('v_')) {
        await api(`/api/user/vehicles/${id}`, { method: 'DELETE' })
      }
      setVehicles(list => list.filter(x => x.id !== id))
      close()
      if (v) toast.warning(t('toast.vehicleRemoved'), v.name)
    } catch (err) {
      toast.error(t('toast.deleteFailed'), err instanceof ApiError ? err.message : '')
    }
  }

  if (loading) {
    return (
      <Card padding="md">
        <div className="flex items-center justify-center py-12">
          <Spinner size="md" />
        </div>
      </Card>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      {vehicles.length === 0 ? (
        <Card padding="lg">
          <div className="text-center py-8">
            <Car className="mx-auto h-12 w-12 text-[var(--text-disabled)] mb-3" />
            <p className="text-sm font-medium text-[var(--text-secondary)]">Noch keine Fahrzeuge</p>
            <p className="mt-1 text-xs text-[var(--text-disabled)]">Füge dein erstes Fahrzeug hinzu, um Tankkosten zu verfolgen.</p>
          </div>
        </Card>
      ) : (
        vehicles.map(v => (
          <motion.div
            key={v.id}
            layout
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          >
            <Card padding="md">
              <div className="flex items-start gap-4">
                {/* Color stripe + icon */}
                <div
                  className="relative flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl text-3xl"
                  style={{ background: `${v.color}1f`, border: `1px solid ${v.color}55` }}
                >
                  {v.icon}
                  <span
                    className="absolute -bottom-1 left-1/2 h-1 w-8 -translate-x-1/2 rounded-full"
                    style={{ background: v.color }}
                  />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                    <p className="font-semibold text-[var(--text-primary)]">{v.name}</p>
                    <Badge variant="brand">{v.fuel}</Badge>
                  </div>
                  <p className="text-xs text-[var(--text-tertiary)]">
                    {v.brand} {v.model} · {v.year} · {v.plate}
                  </p>

                  {/* Stats row */}
                  <div className="mt-2 grid grid-cols-3 gap-2 max-w-md">
                    <Stat icon={<FuelIcon />}     label="Tank"      value={`${v.tankSize} L`} />
                    <Stat icon={<Gauge />}        label="Verbrauch" value={`${v.avgConsumption} L`} sub="/ 100 km" />
                    <Stat icon={<TrendingDown />} label="Reichweite" value={`${Math.round((v.tankSize / v.avgConsumption) * 100)} km`} />
                  </div>
                </div>

                <div className="flex flex-col gap-1.5 shrink-0">
                  <Button variant="ghost" size="sm" icon={<Pencil />} onClick={() => open(v)}>{t('common.edit')}</Button>
                  <Button variant="danger" size="sm" icon={<Trash2 />} onClick={() => del(v.id)}>{t('common.remove')}</Button>
                </div>
              </div>
            </Card>
          </motion.div>
        ))
      )}

      <Button variant="secondary" fullWidth icon={<Plus />} onClick={() => open(null)}>
        {t('settings.addVehicle')}
      </Button>

      <VehicleEditModal
        open={modalOpen}
        onClose={close}
        onSave={save}
        onDelete={editing ? del : undefined}
        vehicle={editing}
      />
    </div>
  )
}

function Stat({ icon, label, value, sub }: { icon: React.ReactNode; label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elev-2)] px-2.5 py-1.5">
      <p className="text-[9px] font-semibold uppercase tracking-wide text-[var(--text-disabled)] flex items-center gap-1">
        <span className="[&_svg]:h-2.5 [&_svg]:w-2.5">{icon}</span>
        {label}
      </p>
      <p className="text-sm font-bold tabular-nums text-[var(--text-primary)] leading-none mt-0.5">
        {value}
        {sub && <span className="text-[9px] font-normal text-[var(--text-tertiary)] ml-0.5">{sub}</span>}
      </p>
    </div>
  )
}

/* ─── Notifications tab — channels, quiet hours, per-alert settings ──────── */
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

function AlertsTab() {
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

/* ─── Appearance tab — fully wired to ThemeContext ────────────────────────── */
function AppearanceTab() {
  const t = useT()
  const toast = useToast()
  const { theme, setTheme } = useTheme()

  const themeOptions: { value: 'dark' | 'light' | 'system'; label: string; icon: typeof Sun; preview: string }[] = [
    { value: 'dark',   label: t('settings.theme.dark'),   icon: Moon,    preview: 'linear-gradient(135deg, oklch(0.13 0.027 254), oklch(0.09 0.025 254))' },
    { value: 'light',  label: t('settings.theme.light'),  icon: Sun,     preview: 'linear-gradient(135deg, oklch(0.97 0.005 250), oklch(1 0 0))' },
    { value: 'system', label: t('settings.theme.system'), icon: Monitor, preview: 'linear-gradient(135deg, oklch(0.34 0.030 250), oklch(0.92 0.008 250))' },
  ]

  const accents: { color: string; label: string }[] = [
    { color: 'oklch(0.65 0.24 252)', label: t('settings.accent.indigo') },
    { color: 'oklch(0.82 0.16 200)', label: t('settings.accent.cyan') },
    { color: 'oklch(0.68 0.27 340)', label: t('settings.accent.violet') },
    { color: 'oklch(0.74 0.18 155)', label: t('settings.accent.green') },
    { color: 'oklch(0.82 0.17 80)',  label: t('settings.accent.amber') },
  ]

  const [accent, setAccent] = useState<string>(() => localStorage.getItem('tp-accent') ?? accents[0].color)

  const applyAccent = (c: string, label: string) => {
    setAccent(c)
    localStorage.setItem('tp-accent', c)
    document.documentElement.style.setProperty('--accent', c)
    toast.success(t('settings.toastAccent'), label)
  }

  return (
    <div className="flex flex-col gap-5">
      <Card padding="md">
        <CardTitle>{t('settings.colorScheme')}</CardTitle>
        <CardContent>
          <div className="grid grid-cols-3 gap-3">
            {themeOptions.map(opt => {
              const active = theme === opt.value
              const Icon = opt.icon
              return (
                <button
                  key={opt.value}
                  onClick={() => { setTheme(opt.value); toast.success(t('settings.toastThemeChanged'), opt.label) }}
                  className={`group relative overflow-hidden rounded-2xl border transition-all duration-200 ${
                    active
                      ? 'border-[oklch(0.65_0.24_252/0.6)] shadow-[0_0_0_3px_oklch(0.65_0.24_252/0.15)]'
                      : 'border-[var(--border-default)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <div className="relative h-16 w-full" style={{ background: opt.preview }}>
                    <Icon className={`absolute inset-0 m-auto h-5 w-5 ${opt.value === 'light' ? 'text-slate-700' : 'text-white/80'}`} />
                  </div>
                  <div className="flex items-center justify-between px-3 py-2">
                    <span className="text-xs font-medium text-[var(--text-secondary)]">{opt.label}</span>
                    {active && <Check className="h-3 w-3 text-[oklch(0.74_0.18_155)]" />}
                  </div>
                </button>
              )
            })}
          </div>
        </CardContent>
      </Card>

      <Card padding="md">
        <CardTitle>{t('settings.accent')}</CardTitle>
        <CardContent>
          <div className="flex flex-wrap items-center gap-3">
            {accents.map(({ color, label }) => {
              const active = accent === color
              return (
                <button
                  key={label}
                  title={label}
                  onClick={() => applyAccent(color, label)}
                  aria-label={label}
                  className={`group relative h-9 w-9 rounded-full border-2 transition-all duration-200 hover:scale-110 ${
                    active ? 'border-white ring-2 ring-offset-2 ring-offset-[var(--bg-base)] ring-[var(--border-strong)]' : 'border-transparent'
                  }`}
                  style={{ background: color }}
                >
                  {active && <Check className="absolute inset-0 m-auto h-4 w-4 text-white drop-shadow" />}
                </button>
              )
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

/* ─── Language & Region tab — fully wired to LocaleContext ────────────────── */
// (CURRENCY_LOCALE mapping removed — use locale directly with Intl APIs)

function formatCurrency(amount: number, currency: string, locale: Locale): string {
  try {
    return new Intl.NumberFormat(LOCALE_TO_BCP47[locale], { style: 'currency', currency }).format(amount)
  } catch {
    return `${amount.toFixed(2)} ${currency}`
  }
}

function formatNumber(value: number, locale: Locale): string {
  return new Intl.NumberFormat(LOCALE_TO_BCP47[locale], { minimumFractionDigits: 2, maximumFractionDigits: 3 }).format(value)
}

function formatDate(date: Date, locale: Locale): string {
  return new Intl.DateTimeFormat(LOCALE_TO_BCP47[locale], { dateStyle: 'long' }).format(date)
}

const LOCALE_TO_BCP47: Record<Locale, string> = { de: 'de-DE', en: 'en-GB', fr: 'fr-FR' }

function LanguageTab() {
  const t = useT()
  const toast = useToast()
  const { locale, setLocale } = useLocale()
  const [currency, setCurrency] = useState(() => localStorage.getItem('tp-currency') ?? 'EUR')
  const [unit, setUnit] = useState(() => localStorage.getItem('tp-unit') ?? 'L')

  const LANG_OPTIONS = [
    { value: 'de' as Locale, label: t('settings.langDe'), native: 'Deutsch' },
    { value: 'en' as Locale, label: t('settings.langEn'), native: 'English' },
    { value: 'fr' as Locale, label: t('settings.langFr'), native: 'Français' },
  ]

  const handleLocaleChange = (v: Locale) => {
    setLocale(v)
    const labels: Record<Locale, string> = { de: 'Deutsch', en: 'English', fr: 'Français' }
    setTimeout(() => toast.success(t('settings.toastLangChanged'), labels[v]), 100)
  }

  type CurrencyCode = 'EUR' | 'CHF' | 'USD' | 'GBP'
  type UnitCode     = 'L' | 'gal'

  const handleCurrency = (v: CurrencyCode) => {
    setCurrency(v)
    localStorage.setItem('tp-currency', v)
  }

  const handleUnit = (v: UnitCode) => {
    setUnit(v)
    localStorage.setItem('tp-unit', v)
  }

  const CURRENCY_OPTIONS: FancyOption<CurrencyCode>[] = [
    { value: 'EUR', label: t('settings.curEur'), subLabel: 'Europäische Union',         icon: <CurrencyIcon code="EUR" /> },
    { value: 'CHF', label: t('settings.curChf'), subLabel: 'Schweiz, Liechtenstein',    icon: <CurrencyIcon code="CHF" /> },
    { value: 'USD', label: t('settings.curUsd'), subLabel: 'Vereinigte Staaten',        icon: <CurrencyIcon code="USD" /> },
    { value: 'GBP', label: t('settings.curGbp'), subLabel: 'Vereinigtes Königreich',    icon: <CurrencyIcon code="GBP" /> },
  ]

  const UNIT_OPTIONS: FancyOption<UnitCode>[] = [
    { value: 'L',   label: t('settings.unitLiter'),  subLabel: 'Metrisches System',  icon: <UnitIcon unit="L" /> },
    { value: 'gal', label: t('settings.unitGallon'), subLabel: 'US-Maßeinheit',     icon: <UnitIcon unit="gal" /> },
  ]

  // Live preview values
  const samplePrice = 1.789
  const sampleAmount = 127.45
  const today = new Date()

  return (
    <div className="flex flex-col gap-5">
      <Card padding="md" className="!overflow-visible">
        <CardTitle>
          <span className="flex items-center gap-2">
            <FlagIcon locale={locale} size={20} />
            {t('settings.language')}
          </span>
        </CardTitle>
        <CardContent>
          <div className="flex flex-col gap-4">
            <LanguageSelect
              label={t('settings.lang')}
              value={locale}
              onChange={handleLocaleChange}
              options={LANG_OPTIONS}
            />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FancySelect<CurrencyCode>
                label={t('settings.currency')}
                value={currency as CurrencyCode}
                onChange={handleCurrency}
                options={CURRENCY_OPTIONS}
              />
              <FancySelect<UnitCode>
                label={t('settings.unit')}
                value={unit as UnitCode}
                onChange={handleUnit}
                options={UNIT_OPTIONS}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Live preview */}
      <Card padding="md">
        <CardTitle>{t('settings.preview')}</CardTitle>
        <CardContent>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <PreviewRow
              label={t('settings.previewPrice')}
              value={
                <span>
                  {formatNumber(samplePrice, locale)}{' '}
                  <span className="text-[var(--text-tertiary)] text-xs">{currency === 'EUR' ? '€' : currency} / {unit}</span>
                </span>
              }
            />
            <PreviewRow
              label={t('settings.previewMonthly')}
              value={formatCurrency(sampleAmount, currency, locale)}
            />
            <PreviewRow
              label={t('settings.previewDate')}
              value={formatDate(today, locale)}
            />
          </div>
        </CardContent>
      </Card>

      {/* All languages strip — visual feedback */}
      <Card padding="md">
        <CardTitle>{t('settings.availableLangs')}</CardTitle>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {LANG_OPTIONS.map(opt => {
              const active = opt.value === locale
              return (
                <button
                  key={opt.value}
                  onClick={() => handleLocaleChange(opt.value)}
                  className={`group flex items-center gap-2 rounded-xl border px-3 py-2 transition-all duration-200 ${
                    active
                      ? 'border-[oklch(0.65_0.24_252/0.5)] bg-[oklch(0.65_0.24_252/0.1)] shadow-[0_0_0_3px_oklch(0.65_0.24_252/0.12)]'
                      : 'border-[var(--border-default)] hover:border-[var(--border-strong)] hover:bg-[var(--border-subtle)]'
                  }`}
                >
                  <FlagIcon locale={opt.value} size={20} />
                  <span className={`text-sm font-medium ${active ? 'text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'}`}>
                    {opt.native}
                  </span>
                  {active && <Check className="h-3.5 w-3.5 text-[oklch(0.82_0.16_200)]" />}
                </button>
              )
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

function PreviewRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elev-2)] px-4 py-3">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text-tertiary)]">{label}</p>
      <p className="mt-1 text-base font-semibold text-[var(--text-primary)] tabular-nums">{value}</p>
    </div>
  )
}

/* ─── Security tab — 2FA, password change, sessions, danger zone ──────────── */
interface ApiSession {
  id: string
  userAgent: string | null
  ip: string | null
  createdAt: number
  lastUsedAt: number
  expiresAt: number
  current?: boolean
}

interface ApiLoginEvent {
  id: string
  eventType: string
  provider: string | null
  success: boolean
  failureReason: string | null
  userAgent: string | null
  ip: string | null
  createdAt: number
}

interface EnrollmentPayload { secret: string; otpauthUrl: string; qrDataUrl: string }

function SecurityTab() {
  const t = useT()
  const toast = useToast()
  const [twoFA, setTwoFA] = useState(false)
  const [twoFAStep, setTwoFAStep] = useState<'idle' | 'qr' | 'verify' | 'done' | 'disable'>('idle')
  const [enrollment, setEnrollment] = useState<EnrollmentPayload | null>(null)
  const [otpCode, setOtpCode] = useState('')
  const [backupCodes, setBackupCodes] = useState<string[] | null>(null)
  const [twoFAError, setTwoFAError] = useState<string | null>(null)
  const [twoFASubmitting, setTwoFASubmitting] = useState(false)

  const [pwOpen, setPwOpen] = useState(false)
  const [pwForm, setPwForm] = useState({ current: '', next: '', confirm: '' })
  const [pwErrors, setPwErrors] = useState<Record<string, string>>({})
  const [sessions, setSessions] = useState<ApiSession[]>([])
  const [loginEvents, setLoginEvents] = useState<ApiLoginEvent[]>([])
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState('')

  useEffect(() => {
    let cancelled = false
    Promise.all([
      api<{ sessions: ApiSession[] }>('/api/auth/sessions').catch(() => ({ sessions: [] as ApiSession[] })),
      api<{ events: ApiLoginEvent[] }>('/api/auth/login-history').catch(() => ({ events: [] as ApiLoginEvent[] })),
      api<{ enabled: boolean }>('/api/auth/2fa/status').catch(() => ({ enabled: false })),
    ]).then(([s, e, twofa]) => {
      if (cancelled) return
      setSessions(s.sessions)
      setLoginEvents(e.events)
      setTwoFA(twofa.enabled)
    })
    return () => { cancelled = true }
  }, [])

  const start2FASetup = async () => {
    setTwoFAError(null)
    setTwoFASubmitting(true)
    try {
      const result = await api<EnrollmentPayload>('/api/auth/2fa/setup', { method: 'POST' })
      setEnrollment(result)
      setTwoFAStep('qr')
    } catch (err) {
      setTwoFAError(err instanceof ApiError ? err.message : 'Setup fehlgeschlagen')
    } finally {
      setTwoFASubmitting(false)
    }
  }

  const handle2FAToggle = () => {
    setTwoFAError(null)
    if (twoFA) {
      setTwoFAStep('disable')
      setOtpCode('')
    } else {
      void start2FASetup()
    }
  }

  const verify2FA = async () => {
    setTwoFAError(null)
    if (otpCode.length !== 6) {
      setTwoFAError('6-stelliger Code erforderlich')
      return
    }
    setTwoFASubmitting(true)
    try {
      const result = await api<{ ok: boolean; backupCodes: string[] }>('/api/auth/2fa/enable', {
        method: 'POST',
        body: { code: otpCode },
      })
      setTwoFA(true)
      setBackupCodes(result.backupCodes)
      setTwoFAStep('done')
      setOtpCode('')
      toast.success(t('toast.twofaEnabled'), t('toast.twofaEnabledBody'))
    } catch (err) {
      setTwoFAError(err instanceof ApiError ? err.message : 'Code ungültig')
    } finally {
      setTwoFASubmitting(false)
    }
  }

  const disable2FA = async () => {
    if (otpCode.length < 6) {
      setTwoFAError('Bitte Code oder Backup-Code eingeben')
      return
    }
    setTwoFASubmitting(true)
    try {
      await api('/api/auth/2fa/disable', { method: 'POST', body: { code: otpCode } })
      setTwoFA(false)
      setTwoFAStep('idle')
      setOtpCode('')
      setEnrollment(null)
      setBackupCodes(null)
      toast.warning(t('toast.twofaDisabled'))
    } catch (err) {
      setTwoFAError(err instanceof ApiError ? err.message : 'Deaktivierung fehlgeschlagen')
    } finally {
      setTwoFASubmitting(false)
    }
  }

  const submitPw = (e: React.FormEvent) => {
    e.preventDefault()
    const errs: Record<string, string> = {}
    if (!pwForm.current) errs.current = 'Aktuelles Passwort erforderlich'
    if (pwForm.next.length < 8) errs.next = 'Min. 8 Zeichen'
    if (pwForm.next !== pwForm.confirm) errs.confirm = 'Passwörter stimmen nicht überein'
    setPwErrors(errs)
    if (Object.keys(errs).length) return
    setPwOpen(false)
    setPwForm({ current: '', next: '', confirm: '' })
    toast.success(t('toast.pwChanged'), t('toast.pwChangedBody'))
  }

  const revokeSession = async (id: string) => {
    try {
      await api(`/api/auth/sessions/${id}`, { method: 'DELETE' })
      setSessions(list => list.filter(x => x.id !== id))
      toast.warning(t('toast.sessionEnded'))
    } catch {
      toast.error(t('toast.sessionEndFailed'))
    }
  }

  const revokeAll = async () => {
    try {
      await api('/api/auth/sessions/revoke-others', { method: 'POST' })
      setSessions(list => list.filter(x => x.current))
      toast.warning(t('toast.allOtherSessionsEnded'))
    } catch {
      toast.error(t('toast.sessionEndFailed'))
    }
  }

  const handleDelete = () => {
    if (deleteConfirm !== 'KONTO LÖSCHEN') {
      toast.error(t('toast.deleteConfirmMismatch'))
      return
    }
    setDeleteOpen(false)
    setDeleteConfirm('')
    toast.warning(t('toast.accountDeletion'), t('toast.accountDeletionBody'))
  }

  return (
    <div className="flex flex-col gap-5">
      {/* 2FA card */}
      <Card padding="md">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-1">
              <CardTitle>Zwei-Faktor-Authentifizierung</CardTitle>
              {twoFA && <Badge variant="success" dot>Aktiv</Badge>}
            </div>
            <p className="text-xs text-[var(--text-tertiary)]">
              Schütze dein Konto mit einem zusätzlichen Code beim Anmelden. Empfohlen.
            </p>
          </div>
          <Toggle checked={twoFA} onChange={handle2FAToggle} disabled={twoFASubmitting} />
        </div>

        {twoFAStep === 'qr' && enrollment && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            className="mt-4 overflow-hidden"
          >
            <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-elev-2)] p-5">
              <p className="text-sm font-medium text-[var(--text-primary)] mb-3">Schritt 1/2 — Authenticator-App einrichten</p>
              <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
                <img
                  src={enrollment.qrDataUrl}
                  alt="QR-Code für Authenticator-App"
                  className="h-32 w-32 shrink-0 rounded-xl bg-white"
                />
                <div className="flex-1">
                  <p className="text-xs text-[var(--text-tertiary)] mb-2">
                    Scanne den QR-Code mit deiner Authenticator-App (Google Authenticator, Authy, 1Password, …) — oder gib das Secret manuell ein:
                  </p>
                  <div className="rounded-lg bg-[var(--bg-elev-3)] px-3 py-2 font-mono text-[11px] text-[var(--text-secondary)] break-all">
                    {enrollment.secret}
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    className="mt-3"
                    onClick={() => { navigator.clipboard?.writeText(enrollment.secret); toast.success(t('toast.secretCopied')) }}
                  >
                    Secret kopieren
                  </Button>
                </div>
              </div>
              <div className="mt-4 flex items-center justify-end gap-2">
                <Button variant="ghost" onClick={() => { setTwoFAStep('idle'); setEnrollment(null) }}>Abbrechen</Button>
                <Button variant="primary" onClick={() => setTwoFAStep('verify')}>Weiter</Button>
              </div>
            </div>
          </motion.div>
        )}

        {twoFAStep === 'verify' && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            className="mt-4 overflow-hidden"
          >
            <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-elev-2)] p-5">
              <p className="text-sm font-medium text-[var(--text-primary)] mb-3">Schritt 2/2 — Code eingeben</p>
              <p className="text-xs text-[var(--text-tertiary)] mb-3">Gib den 6-stelligen Code aus deiner App ein:</p>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={6}
                  value={otpCode}
                  onChange={e => { setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6)); setTwoFAError(null) }}
                  placeholder="000000"
                  className="flex-1 h-12 rounded-xl border border-[var(--border-default)] glass px-4 text-center font-mono text-2xl tabular-nums tracking-[0.4em] text-[var(--text-primary)] outline-none focus:border-[oklch(0.65_0.24_252/0.6)]"
                  autoFocus
                />
                <Button variant="primary" size="lg" loading={twoFASubmitting} onClick={verify2FA} disabled={otpCode.length !== 6}>
                  Bestätigen
                </Button>
              </div>
              {twoFAError && (
                <p className="mt-2 text-xs text-[oklch(0.65_0.24_25)]">{twoFAError}</p>
              )}
              <div className="mt-4 flex items-center justify-end">
                <Button variant="ghost" size="sm" onClick={() => { setTwoFAStep('idle'); setOtpCode('') }}>Abbrechen</Button>
              </div>
            </div>
          </motion.div>
        )}

        {twoFAStep === 'done' && backupCodes && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            className="mt-4 overflow-hidden"
          >
            <div className="rounded-2xl border border-[oklch(0.74_0.18_155/0.3)] bg-[oklch(0.74_0.18_155/0.06)] p-5">
              <p className="text-sm font-semibold text-[var(--text-primary)] mb-1">🎉 2FA aktiviert!</p>
              <p className="text-xs text-[var(--text-tertiary)] mb-3">
                <strong>Speichere diese Backup-Codes sicher</strong> — sie werden nur einmal angezeigt und können verwendet werden, falls du keinen Zugriff auf deine Authenticator-App hast.
              </p>
              <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-[var(--bg-elev-3)] px-3 py-2.5 font-mono text-xs text-[var(--text-secondary)]">
                {backupCodes.map(c => <div key={c} className="tracking-wider">{c}</div>)}
              </div>
              <div className="mt-3 flex items-center justify-end gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    navigator.clipboard?.writeText(backupCodes.join('\n'))
                    toast.success(t('toast.backupCodesCopied'))
                  }}
                >
                  Alle kopieren
                </Button>
                <Button variant="primary" size="sm" onClick={() => { setTwoFAStep('idle'); setBackupCodes(null) }}>
                  Habe ich gespeichert
                </Button>
              </div>
            </div>
          </motion.div>
        )}

        {twoFAStep === 'disable' && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            className="mt-4 overflow-hidden"
          >
            <div className="rounded-2xl border border-[oklch(0.65_0.24_25/0.3)] bg-[oklch(0.65_0.24_25/0.05)] p-5">
              <p className="text-sm font-medium text-[var(--text-primary)] mb-3">2FA deaktivieren</p>
              <p className="text-xs text-[var(--text-tertiary)] mb-3">
                Gib einen aktuellen Code aus deiner Authenticator-App oder einen Backup-Code ein:
              </p>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  inputMode="text"
                  maxLength={20}
                  value={otpCode}
                  onChange={e => { setOtpCode(e.target.value); setTwoFAError(null) }}
                  placeholder="123456 oder abcde-12345"
                  className="flex-1 h-10 rounded-xl border border-[var(--border-default)] glass px-3 text-sm font-mono text-[var(--text-primary)] outline-none focus:border-[oklch(0.65_0.24_25/0.5)]"
                  autoFocus
                />
                <Button variant="danger" loading={twoFASubmitting} onClick={disable2FA}>
                  Deaktivieren
                </Button>
              </div>
              {twoFAError && <p className="mt-2 text-xs text-[oklch(0.65_0.24_25)]">{twoFAError}</p>}
              <div className="mt-3 flex items-center justify-end">
                <Button variant="ghost" size="sm" onClick={() => { setTwoFAStep('idle'); setOtpCode('') }}>Abbrechen</Button>
              </div>
            </div>
          </motion.div>
        )}

        {twoFA && twoFAStep === 'idle' && (
          <div className="mt-3 text-xs text-[var(--text-tertiary)]">
            <Check className="inline h-3 w-3 mr-1 text-[oklch(0.74_0.18_155)]" />
            2FA ist aktiv. Bei jeder Anmeldung wirst du nach einem Code gefragt.
          </div>
        )}
      </Card>

      {/* Password change */}
      <Card padding="md">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Passwort</CardTitle>
            <p className="mt-1 text-xs text-[var(--text-tertiary)]">Zuletzt geändert vor 47 Tagen</p>
          </div>
          <Button variant="secondary" onClick={() => setPwOpen(true)}>{t('settings.changePw')}</Button>
        </div>

        {pwOpen && (
          <motion.form
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            onSubmit={submitPw}
            className="mt-4 overflow-hidden"
          >
            <div className="flex flex-col gap-3 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-elev-2)] p-5">
              <Input
                label="Aktuelles Passwort"
                type="password"
                value={pwForm.current}
                onChange={e => setPwForm(f => ({ ...f, current: e.target.value }))}
                error={pwErrors.current}
              />
              <Input
                label="Neues Passwort"
                type="password"
                value={pwForm.next}
                onChange={e => setPwForm(f => ({ ...f, next: e.target.value }))}
                error={pwErrors.next}
                hint="Min. 8 Zeichen, mit Zahl und Sonderzeichen"
              />
              <Input
                label="Neues Passwort bestätigen"
                type="password"
                value={pwForm.confirm}
                onChange={e => setPwForm(f => ({ ...f, confirm: e.target.value }))}
                error={pwErrors.confirm}
              />
              <div className="flex items-center justify-end gap-2 pt-2">
                <Button type="button" variant="ghost" onClick={() => { setPwOpen(false); setPwForm({ current: '', next: '', confirm: '' }); setPwErrors({}) }}>
                  Abbrechen
                </Button>
                <Button type="submit" variant="primary">Passwort ändern</Button>
              </div>
            </div>
          </motion.form>
        )}
      </Card>

      {/* Active sessions */}
      <Card padding="none">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-subtle)]">
          <div>
            <CardTitle>Aktive Sessions</CardTitle>
            <p className="mt-1 text-xs text-[var(--text-tertiary)]">{sessions.length} Geräte angemeldet</p>
          </div>
          {sessions.length > 1 && (
            <Button variant="danger" size="sm" onClick={revokeAll}>Alle anderen beenden</Button>
          )}
        </div>
        <div className="divide-y divide-[var(--border-subtle)]">
          {sessions.length === 0 && (
            <div className="px-5 py-8 text-center text-sm text-[var(--text-tertiary)]">
              Keine aktiven Sessions.
            </div>
          )}
          {sessions.map(s => {
            const ua = parseUserAgent(s.userAgent)
            return (
              <div key={s.id} className="flex items-center gap-4 px-5 py-4">
                <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${s.current ? 'bg-[oklch(0.74_0.18_155/0.15)] text-[oklch(0.74_0.18_155)]' : 'bg-[var(--bg-elev-3)] text-[var(--text-secondary)]'}`}>
                  {ua.isMobile ? <Phone className="h-4 w-4" /> : <Monitor className="h-4 w-4" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium text-[var(--text-primary)] truncate">{ua.device} · {ua.os}</p>
                    {s.current && <Badge variant="success" size="sm">Diese Sitzung</Badge>}
                  </div>
                  <p className="text-xs text-[var(--text-tertiary)] truncate">
                    {ua.browser} · {maskIp(s.ip)} · {relativeTime(s.lastUsedAt)}
                  </p>
                </div>
                {!s.current && (
                  <button
                    onClick={() => revokeSession(s.id)}
                    className="text-xs font-medium text-[oklch(0.65_0.24_25)] hover:underline"
                  >
                    Beenden
                  </button>
                )}
              </div>
            )
          })}
        </div>
      </Card>

      {/* Login history */}
      <Card padding="none">
        <div className="px-5 py-4 border-b border-[var(--border-subtle)]">
          <CardTitle>Anmelde-Verlauf</CardTitle>
          <p className="mt-1 text-xs text-[var(--text-tertiary)]">Letzte 100 Ereignisse — registriert im Audit-Log.</p>
        </div>
        <div className="max-h-80 overflow-y-auto divide-y divide-[var(--border-subtle)]">
          {loginEvents.length === 0 && (
            <div className="px-5 py-8 text-center text-sm text-[var(--text-tertiary)]">
              Noch keine Ereignisse.
            </div>
          )}
          {loginEvents.map(e => {
            const ua = parseUserAgent(e.userAgent)
            const labels: Record<string, string> = {
              login_success: 'Erfolgreiche Anmeldung',
              login_failed:  'Fehlgeschlagene Anmeldung',
              logout:        'Abmeldung',
              register:      'Registrierung',
              oauth_login:   'Google-Anmeldung',
            }
            return (
              <div key={e.id} className="flex items-start gap-3 px-5 py-3">
                <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                  e.success
                    ? 'bg-[oklch(0.74_0.18_155/0.12)] text-[oklch(0.74_0.18_155)]'
                    : 'bg-[oklch(0.65_0.24_25/0.12)] text-[oklch(0.65_0.24_25)]'
                }`}>
                  {e.success
                    ? <ShieldCheck className="h-3.5 w-3.5" />
                    : <AlertCircle className="h-3.5 w-3.5" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-medium text-[var(--text-primary)]">{labels[e.eventType] ?? e.eventType}</p>
                    {e.provider && <Badge variant="default" size="sm">{e.provider}</Badge>}
                    {!e.success && e.failureReason && (
                      <Badge variant="danger" size="sm">{e.failureReason}</Badge>
                    )}
                  </div>
                  <p className="text-[11px] text-[var(--text-tertiary)] truncate">
                    {ua.device} · {ua.browser} · {maskIp(e.ip)}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-[11px] text-[var(--text-tertiary)] tabular-nums whitespace-nowrap">{relativeTime(e.createdAt)}</p>
                  <p className="text-[10px] text-[var(--text-disabled)]">{new Date(e.createdAt).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</p>
                </div>
              </div>
            )
          })}
        </div>
      </Card>

      {/* Danger zone */}
      <Card padding="md" className="border-[oklch(0.65_0.24_25/0.3)]">
        <CardTitle className="text-[oklch(0.65_0.24_25)]">Gefahrenzone</CardTitle>
        <p className="mt-1 text-xs text-[var(--text-tertiary)]">Diese Aktion kann nicht rückgängig gemacht werden.</p>

        {!deleteOpen ? (
          <div className="mt-4">
            <Button variant="danger" icon={<Trash2 />} onClick={() => setDeleteOpen(true)}>{t('settings.deleteAccount')}</Button>
          </div>
        ) : (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            className="mt-4 overflow-hidden"
          >
            <div className="rounded-2xl border border-[oklch(0.65_0.24_25/0.3)] bg-[oklch(0.65_0.24_25/0.05)] p-4">
              <p className="text-sm font-medium text-[var(--text-primary)] mb-2">
                Gib zur Bestätigung <span className="font-mono font-bold text-[oklch(0.65_0.24_25)]">KONTO LÖSCHEN</span> ein:
              </p>
              <Input
                value={deleteConfirm}
                onChange={e => setDeleteConfirm(e.target.value)}
                placeholder="KONTO LÖSCHEN"
              />
              <div className="mt-3 flex items-center justify-end gap-2">
                <Button variant="ghost" onClick={() => { setDeleteOpen(false); setDeleteConfirm('') }}>Abbrechen</Button>
                <Button variant="danger" disabled={deleteConfirm !== 'KONTO LÖSCHEN'} onClick={handleDelete}>
                  Endgültig löschen
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </Card>
    </div>
  )
}

/* ─── Billing tab ─────────────────────────────────────────────────────────── */
function BillingTab() {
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

/* ─── Main page ──────────────────────────────────────────────────────────── */
export default function SettingsPage() {
  const t = useT()
  const toast = useToast()
  const navigate = useNavigate()
  const { logout } = useAuth()
  const [activeSection, setActiveSection] = useState('profile')

  const handleLogout = async () => {
    await logout()
    toast.success(t('toast.signedOut'))
    navigate('/login')
  }

  const SIDEBAR_ITEMS = [
    { id: 'profile',     icon: User,       label: t('settings.profile') },
    { id: 'vehicles',    icon: Car,        label: t('settings.vehicles') },
    { id: 'alerts',      icon: Bell,       label: t('settings.alerts') },
    { id: 'appearance',  icon: Palette,    label: t('settings.appearance') },
    { id: 'security',    icon: Shield,     label: t('settings.security') },
    { id: 'billing',     icon: CreditCard, label: t('settings.billing') },
    { id: 'language',    icon: Globe,      label: t('settings.language') },
  ]

  const CONTENT: Record<string, React.ReactNode> = {
    profile:    <ProfileTab />,
    vehicles:   <VehiclesTab />,
    alerts:     <AlertsTab />,
    appearance: <AppearanceTab />,
    security:   <SecurityTab />,
    billing:    <BillingTab />,
    language:   <LanguageTab />,
  }

  return (
    <main className="min-h-screen pt-20 pb-20 md:pb-0">
      <div className="mx-auto max-w-6xl px-5 py-8 md:px-8">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">{t('settings.title')}</h1>
          <p className="mt-1 text-sm text-[var(--text-tertiary)]">{t('settings.subtitle')}</p>
        </div>

        <div className="flex flex-col gap-5 lg:flex-row">
          {/* Sidebar */}
          <aside className="w-full shrink-0 lg:w-56">
            <nav className="flex flex-col gap-0.5">
              {SIDEBAR_ITEMS.map(({ id, icon: Icon, label }) => (
                <button
                  key={id}
                  onClick={() => setActiveSection(id)}
                  className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-all text-left ${
                    activeSection === id
                      ? 'bg-[oklch(0.65_0.24_252/0.12)] text-[oklch(0.82_0.16_200)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--border-subtle)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {label}
                  <ChevronRight className={`ml-auto h-3.5 w-3.5 transition-opacity ${activeSection === id ? 'opacity-100' : 'opacity-0'}`} />
                </button>
              ))}
              <div className="mt-3 border-t border-[var(--border-subtle)] pt-3">
                <button
                  onClick={handleLogout}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-[oklch(0.65_0.24_25)] hover:bg-[oklch(0.65_0.24_25/0.08)] transition-colors w-full"
                >
                  <LogOut className="h-4 w-4 shrink-0" />
                  {t('settings.logout')}
                </button>
              </div>
            </nav>
          </aside>

          {/* Content */}
          <motion.div
            key={activeSection}
            initial={{ opacity: 0, x: 12 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="flex-1"
          >
            {CONTENT[activeSection] ?? <Card padding="md"><p className="text-[var(--text-tertiary)] text-sm">—</p></Card>}
          </motion.div>
        </div>
      </div>
    </main>
  )
}
