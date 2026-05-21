import { useState } from 'react'
import { motion } from 'framer-motion'
import {
  User, Bell, Shield, Palette, Car, Globe, CreditCard, LogOut,
  Camera, ChevronRight, Check, Sun, Moon, Monitor,
} from 'lucide-react'
import {
  Card, CardTitle, CardContent, Button, Input, Select, Toggle, Badge, useToast,
} from '../components/ui'
import { useTheme } from '../contexts/ThemeContext'
import { useLocale, useT } from '../i18n/LocaleContext'

const FUEL_TYPES = ['E10', 'E5', 'Super Plus', 'Diesel', 'Autogas', 'Strom']

/* ─── Profile tab ─────────────────────────────────────────────────────────── */
function ProfileTab() {
  const t = useT()
  const [name, setName] = useState('Max Mustermann')
  const [email, setEmail] = useState('max@example.de')
  const [bio, setBio] = useState('Pendler aus München. TankPilot spart mir monatlich 15–20 €.')
  const toast = useToast()
  return (
    <div className="flex flex-col gap-5">
      {/* Avatar */}
      <Card padding="md">
        <div className="flex items-center gap-5">
          <div className="relative">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-[oklch(0.82_0.16_200)] via-[oklch(0.65_0.24_252)] to-[oklch(0.68_0.27_340)] text-2xl font-bold text-white shadow-[0_0_20px_oklch(0.65_0.24_252/0.3)]">
              M
            </div>
            <button className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full bg-[var(--bg-elev-3)] border border-[var(--border-default)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors">
              <Camera className="h-3 w-3" />
            </button>
          </div>
          <div>
            <p className="font-semibold text-[var(--text-primary)]">Max Mustermann</p>
            <p className="text-xs text-[var(--text-tertiary)]">{t('settings.memberSince')}</p>
            <Badge variant="success" dot className="mt-1">{t('settings.verified')}</Badge>
          </div>
        </div>
      </Card>

      <Card padding="md">
        <CardTitle>{t('settings.personalData')}</CardTitle>
        <CardContent>
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input label={t('auth.fullName')} value={name} onChange={e => setName(e.target.value)} />
              <Input label={t('auth.email')} type="email" value={email} onChange={e => setEmail(e.target.value)} />
            </div>
            <Input label={t('settings.bioLabel')} value={bio} onChange={e => setBio(e.target.value)} hint={t('settings.bioHint')} />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Select label={t('settings.preferredFuel')}>
                {FUEL_TYPES.map(f => <option key={f}>{f}</option>)}
              </Select>
              <Input label={t('settings.homePostal')} placeholder="80331 München" />
            </div>
            <div className="flex justify-end">
              <Button variant="primary" icon={<Check />} onClick={() => toast.success(t('settings.toastSaved'), t('settings.toastSavedDesc'))}>
                {t('common.save')}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

/* ─── Vehicles tab ────────────────────────────────────────────────────────── */
function VehiclesTab() {
  const t = useT()
  const toast = useToast()
  const vehicles = [
    { id: 1, name: 'VW Golf 8', plate: 'M-TP 2024', fuel: 'E10',    year: '2022', icon: '🚗' },
    { id: 2, name: 'BMW 520d',  plate: 'M-BM 520',  fuel: 'Diesel', year: '2021', icon: '🚙' },
  ]
  return (
    <div className="flex flex-col gap-4">
      {vehicles.map(v => (
        <Card key={v.id} padding="md" hover>
          <div className="flex items-center gap-4">
            <span className="text-3xl">{v.icon}</span>
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <p className="font-semibold text-[var(--text-primary)]">{v.name}</p>
                <Badge variant="brand">{v.fuel}</Badge>
              </div>
              <p className="text-xs text-[var(--text-tertiary)]">{v.plate} · {v.year}</p>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="sm">{t('common.edit')}</Button>
              <Button variant="danger" size="sm" onClick={() => toast.warning(t('common.remove'), v.name)}>
                {t('common.remove')}
              </Button>
            </div>
          </div>
        </Card>
      ))}
      <Button variant="secondary" fullWidth icon={<Car />} onClick={() => toast.info(t('settings.addVehicle'))}>
        {t('settings.addVehicle')}
      </Button>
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
function LanguageTab() {
  const t = useT()
  const toast = useToast()
  const { locale, setLocale } = useLocale()
  const [currency, setCurrency] = useState(() => localStorage.getItem('tp-currency') ?? 'EUR')
  const [unit, setUnit] = useState(() => localStorage.getItem('tp-unit') ?? 'L')

  const handleLocaleChange = (v: 'de' | 'en' | 'fr') => {
    setLocale(v)
    const labels = { de: 'Deutsch', en: 'English', fr: 'Français' }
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

  return (
    <Card padding="md">
      <CardTitle>{t('settings.language')}</CardTitle>
      <CardContent>
        <div className="flex flex-col gap-4">
          <Select
            label={t('settings.lang')}
            value={locale}
            onChange={e => handleLocaleChange(e.target.value as 'de' | 'en' | 'fr')}
          >
            <option value="de">{t('settings.langDe')}</option>
            <option value="en">{t('settings.langEn')}</option>
            <option value="fr">{t('settings.langFr')}</option>
          </Select>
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
      </CardContent>
    </Card>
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
