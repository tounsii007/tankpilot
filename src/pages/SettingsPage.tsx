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
  FlagIcon, LanguageSelect,
} from '../components/ui'
import { useTheme } from '../contexts/ThemeContext'
import { useLocale, useT, type Locale } from '../i18n/LocaleContext'
import { AvatarUpload } from '../components/settings/AvatarUpload'
import { VehicleEditModal, type Vehicle } from '../components/settings/VehicleEditModal'

const FUEL_TYPES = ['E10', 'E5', 'Super Plus', 'Diesel', 'Autogas', 'Strom']

/* ─── Profile tab — rich form with dirty-tracking, validation, verification ── */
const PROFILE_DEFAULTS = {
  name:    'Max Mustermann',
  email:   'max@example.de',
  phone:   '+49 89 123 45678',
  bio:     'Pendler aus München. TankPilot spart mir monatlich 15–20 €.',
  postal:  '80331 München',
  fuel:    'E10',
  avatar:  null as string | null,
  emailVerified: true,
  phoneVerified: false,
}

function ProfileTab() {
  const t = useT()
  const toast = useToast()
  const [form, setForm] = useState(PROFILE_DEFAULTS)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [dirty, setDirty] = useState(false)

  useEffect(() => { setDirty(JSON.stringify(form) !== JSON.stringify(PROFILE_DEFAULTS)) }, [form])

  const update = <K extends keyof typeof form>(k: K, v: typeof form[K]) => {
    setForm(f => ({ ...f, [k]: v }))
    if (errors[k as string]) setErrors(e => { const { [k as string]: _, ...rest } = e; void _; return rest })
  }

  const validate = () => {
    const e: Record<string, string> = {}
    if (!form.name.trim()) e.name = 'Pflichtfeld'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) e.email = 'Ungültige E-Mail'
    if (form.phone && !/^[+\d\s()-]{6,}$/.test(form.phone)) e.phone = 'Ungültige Telefonnummer'
    if (form.bio.length > 160) e.bio = `Zu lang (${form.bio.length}/160)`
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const save = async () => {
    if (!validate()) {
      toast.error('Bitte korrigiere die markierten Felder.')
      return
    }
    setSaving(true)
    await new Promise(r => setTimeout(r, 600))
    setSaving(false)
    setDirty(false)
    toast.success(t('settings.toastSaved'), t('settings.toastSavedDesc'))
  }

  const reset = () => { setForm(PROFILE_DEFAULTS); setErrors({}) }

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
              <Input label={t('settings.homePostal')} leftIcon={<MapPin />} value={form.postal} onChange={e => update('postal', e.target.value)} placeholder="80331 München" />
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

/* ─── Vehicles tab — rich list with edit modal + consumption stats ────────── */
const INITIAL_VEHICLES: Vehicle[] = [
  { id: 'v1', icon: '🚗', name: 'Pendler-Auto',  brand: 'VW',  model: 'Golf 8',    year: 2022, plate: 'M-TP 2024', fuel: 'E10',    tankSize: 50, avgConsumption: 5.8, color: '#1f2937' },
  { id: 'v2', icon: '🚙', name: 'Familien-BMW',  brand: 'BMW', model: '520d Touring', year: 2021, plate: 'M-BM 520',  fuel: 'Diesel', tankSize: 68, avgConsumption: 6.4, color: '#2563eb' },
]

function VehiclesTab() {
  const t = useT()
  const toast = useToast()
  const [vehicles, setVehicles] = useState<Vehicle[]>(INITIAL_VEHICLES)
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Vehicle | null>(null)

  const open = (v: Vehicle | null) => { setEditing(v); setModalOpen(true) }
  const close = () => { setModalOpen(false); setEditing(null) }

  const save = (v: Vehicle) => {
    setVehicles(list => {
      const idx = list.findIndex(x => x.id === v.id)
      if (idx === -1) return [...list, v]
      const copy = [...list]
      copy[idx] = v
      return copy
    })
    close()
    toast.success(editing ? 'Fahrzeug aktualisiert' : 'Fahrzeug hinzugefügt', v.name)
  }

  const del = (id: string) => {
    const v = vehicles.find(x => x.id === id)
    setVehicles(list => list.filter(x => x.id !== id))
    close()
    if (v) toast.warning('Fahrzeug entfernt', v.name)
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

/* ─── Notifications tab ───────────────────────────────────────────────────── */
function AlertsTab() {
  const t = useT()
  const [settings, setSettings] = useState({
    priceAlert: true, weeklyReport: true, appUpdates: false, savingsTips: true, nearbyDeals: false,
  })
  const toast = useToast()
  const toggle = (k: keyof typeof settings) => setSettings(p => ({ ...p, [k]: !p[k] }))

  const items: { key: keyof typeof settings; label: string; desc: string }[] = [
    { key: 'priceAlert',   label: t('settings.alert.price'),   desc: t('settings.alert.priceDesc') },
    { key: 'weeklyReport', label: t('settings.alert.weekly'),  desc: t('settings.alert.weeklyDesc') },
    { key: 'savingsTips',  label: t('settings.alert.tips'),    desc: t('settings.alert.tipsDesc') },
    { key: 'nearbyDeals',  label: t('settings.alert.deals'),   desc: t('settings.alert.dealsDesc') },
    { key: 'appUpdates',   label: t('settings.alert.updates'), desc: t('settings.alert.updatesDesc') },
  ]

  return (
    <Card padding="none">
      <div className="px-5 py-4 border-b border-[var(--border-subtle)]">
        <CardTitle>{t('settings.pushNotifs')}</CardTitle>
      </div>
      <div className="divide-y divide-[var(--border-subtle)]">
        {items.map(({ key, label, desc }) => (
          <div key={key} className="flex items-center justify-between gap-4 px-5 py-4">
            <div>
              <p className="text-sm font-medium text-[var(--text-primary)]">{label}</p>
              <p className="mt-0.5 text-xs text-[var(--text-tertiary)]">{desc}</p>
            </div>
            <Toggle checked={settings[key]} onChange={() => { toggle(key); toast.info(label) }} />
          </div>
        ))}
      </div>
    </Card>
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
const CURRENCY_LOCALE: Record<string, string> = { EUR: 'de-DE', CHF: 'de-CH', USD: 'en-US', GBP: 'en-GB' }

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

  const handleCurrency = (v: string) => {
    setCurrency(v)
    localStorage.setItem('tp-currency', v)
  }

  const handleUnit = (v: string) => {
    setUnit(v)
    localStorage.setItem('tp-unit', v)
  }

  // Live preview values
  const samplePrice = 1.789
  const sampleAmount = 127.45
  const today = new Date()

  return (
    <div className="flex flex-col gap-5">
      <Card padding="md">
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
              <Select
                label={t('settings.currency')}
                value={currency}
                onChange={e => handleCurrency(e.target.value)}
              >
                <option value="EUR">{t('settings.curEur')}</option>
                <option value="CHF">{t('settings.curChf')}</option>
                <option value="USD">{t('settings.curUsd')}</option>
                <option value="GBP">{t('settings.curGbp')}</option>
              </Select>
              <Select
                label={t('settings.unit')}
                value={unit}
                onChange={e => handleUnit(e.target.value)}
              >
                <option value="L">{t('settings.unitLiter')}</option>
                <option value="gal">{t('settings.unitGallon')}</option>
              </Select>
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

/* ─── Security tab ────────────────────────────────────────────────────────── */
function SecurityTab() {
  const t = useT()
  const toast = useToast()
  return (
    <Card padding="md">
      <CardTitle>{t('settings.2faTitle')}</CardTitle>
      <CardContent>
        <div className="flex flex-col gap-3">
          <Button variant="secondary" icon={<Shield />} onClick={() => toast.info(t('settings.enable2fa'))}>
            {t('settings.enable2fa')}
          </Button>
          <Button variant="secondary" onClick={() => toast.info(t('settings.changePw'))}>
            {t('settings.changePw')}
          </Button>
          <Button variant="danger" onClick={() => toast.warning(t('settings.deleteAccount'))}>
            {t('settings.deleteAccount')}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

/* ─── Billing tab ─────────────────────────────────────────────────────────── */
function BillingTab() {
  const t = useT()
  const toast = useToast()
  return (
    <Card padding="md">
      <div className="flex items-center justify-between mb-4">
        <CardTitle>{t('settings.currentPlan')}</CardTitle>
        <Badge variant="success">{t('settings.free')}</Badge>
      </div>
      <p className="text-sm text-[var(--text-tertiary)] mb-4">{t('settings.planBlurb')}</p>
      <Button variant="primary" fullWidth onClick={() => toast.info(t('settings.upgrade'))}>
        {t('settings.upgrade')}
      </Button>
    </Card>
  )
}

/* ─── Main page ──────────────────────────────────────────────────────────── */
export default function SettingsPage() {
  const t = useT()
  const toast = useToast()
  const [activeSection, setActiveSection] = useState('profile')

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
                  onClick={() => toast.warning(t('settings.logout'))}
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
