import { useState } from 'react'
import { motion } from 'framer-motion'
import {
  User, Bell, Shield, Palette, Fuel, Car, Globe, CreditCard, LogOut,
  Camera, ChevronRight, Check,
} from 'lucide-react'
import {
  Card, CardTitle, CardContent, Button, Input, Select, Toggle, Badge,
  Tabs, TabList, TabTrigger, TabContent, useToast,
} from '../components/ui'

const SIDEBAR_ITEMS = [
  { id: 'profile',     icon: User,       label: 'Profil' },
  { id: 'vehicles',    icon: Car,        label: 'Fahrzeuge' },
  { id: 'alerts',      icon: Bell,       label: 'Benachrichtigungen' },
  { id: 'appearance',  icon: Palette,    label: 'Darstellung' },
  { id: 'security',    icon: Shield,     label: 'Sicherheit' },
  { id: 'billing',     icon: CreditCard, label: 'Abonnement' },
  { id: 'language',    icon: Globe,      label: 'Sprache & Region' },
]

const FUEL_TYPES = ['E10', 'E5', 'Super Plus', 'Diesel', 'Autogas', 'Strom']

/* ─── Profile tab ─────────────────────────────────────────────────────────── */
function ProfileTab() {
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
            <p className="text-xs text-[var(--text-tertiary)]">Mitglied seit Januar 2025</p>
            <Badge variant="success" dot className="mt-1">Verifiziert</Badge>
          </div>
        </div>
      </Card>

      {/* Personal info */}
      <Card padding="md">
        <CardTitle>Persönliche Daten</CardTitle>
        <CardContent>
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input label="Vollständiger Name" value={name} onChange={e => setName(e.target.value)} />
              <Input label="E-Mail-Adresse" type="email" value={email} onChange={e => setEmail(e.target.value)} />
            </div>
            <Input label="Kurzbiografie (optional)" value={bio} onChange={e => setBio(e.target.value)} hint="Max. 160 Zeichen." />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Select label="Bevorzugter Kraftstoff">
                {FUEL_TYPES.map(f => <option key={f}>{f}</option>)}
              </Select>
              <Input label="Heimatort / PLZ" placeholder="z. B. 80331 München" />
            </div>
            <div className="flex justify-end">
              <Button variant="primary" icon={<Check />} onClick={() => toast.success('Profil gespeichert', 'Deine Änderungen wurden übernommen.')}>
                Speichern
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
  const toast = useToast()
  const vehicles = [
    { id: 1, name: 'VW Golf 8', plate: 'M-TP 2024', fuel: 'E10', year: '2022', icon: '🚗' },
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
              <Button variant="ghost" size="sm">Bearbeiten</Button>
              <Button variant="danger" size="sm" onClick={() => toast.warning('Fahrzeug entfernt', `${v.name} wurde gelöscht.`)}>
                Entfernen
              </Button>
            </div>
          </div>
        </Card>
      ))}
      <Button variant="secondary" fullWidth icon={<Car />} onClick={() => toast.info('Fahrzeug hinzufügen', 'Formular kommt in der nächsten Iteration.')}>
        Fahrzeug hinzufügen
      </Button>
    </div>
  )
}

/* ─── Notifications tab ───────────────────────────────────────────────────── */
function AlertsTab() {
  const [settings, setSettings] = useState({
    priceAlert: true,
    weeklyReport: true,
    appUpdates: false,
    savingsTips: true,
    nearbyDeals: false,
  })
  const toast = useToast()
  const toggle = (k: keyof typeof settings) => setSettings(p => ({ ...p, [k]: !p[k] }))

  const items = [
    { key: 'priceAlert' as const,    label: 'Preisalarm',            desc: 'Wenn dein Wunschpreis unterschritten wird.' },
    { key: 'weeklyReport' as const,  label: 'Wochenbericht',         desc: 'Zusammenfassung deiner Tankkosten jeden Montag.' },
    { key: 'savingsTips' as const,   label: 'Spartipps',             desc: 'Personalisierte Hinweise zur Kostenoptimierung.' },
    { key: 'nearbyDeals' as const,   label: 'Angebote in der Nähe',  desc: 'Sonderaktionen von Tankstellen in 5 km Umkreis.' },
    { key: 'appUpdates' as const,    label: 'App-Updates',           desc: 'Über neue Funktionen informiert werden.' },
  ]

  return (
    <Card padding="none">
      <div className="px-5 py-4 border-b border-[var(--border-subtle)]">
        <CardTitle>Push-Benachrichtigungen</CardTitle>
      </div>
      <div className="divide-y divide-[var(--border-subtle)]">
        {items.map(({ key, label, desc }) => (
          <div key={key} className="flex items-center justify-between gap-4 px-5 py-4">
            <div>
              <p className="text-sm font-medium text-[var(--text-primary)]">{label}</p>
              <p className="mt-0.5 text-xs text-[var(--text-tertiary)]">{desc}</p>
            </div>
            <Toggle checked={settings[key]} onChange={() => { toggle(key); toast.info(label, `${settings[key] ? 'Deaktiviert' : 'Aktiviert'}.`) }} />
          </div>
        ))}
      </div>
    </Card>
  )
}

/* ─── Appearance tab ─────────────────────────────────────────────────────── */
function AppearanceTab() {
  const toast = useToast()
  return (
    <div className="flex flex-col gap-5">
      <Card padding="md">
        <CardTitle>Farbschema</CardTitle>
        <CardContent>
          <div className="grid grid-cols-3 gap-3">
            {[
              { label: 'Dunkel',      active: true,  preview: 'from-[var(--bg-base)] to-[var(--bg-elev-2)]' },
              { label: 'Hell',        active: false, preview: 'from-slate-100 to-white' },
              { label: 'Systemweit', active: false, preview: 'from-slate-700 to-slate-200' },
            ].map(t => (
              <button
                key={t.label}
                onClick={() => toast.info(`Theme: ${t.label}`, 'Theme-Toggle kommt in Iteration 7.')}
                className={`relative overflow-hidden rounded-2xl border transition-all duration-200 ${t.active ? 'border-[oklch(0.65_0.24_252/0.6)] shadow-[0_0_0_2px_oklch(0.65_0.24_252/0.15)]' : 'border-[var(--border-default)] hover:border-[var(--border-strong)]'}`}
              >
                <div className={`h-16 w-full bg-gradient-to-br ${t.preview}`} />
                <div className="flex items-center justify-between px-3 py-2">
                  <span className="text-xs font-medium text-[var(--text-secondary)]">{t.label}</span>
                  {t.active && <Check className="h-3 w-3 text-[oklch(0.74_0.18_155)]" />}
                </div>
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card padding="md">
        <CardTitle>Akzentfarbe</CardTitle>
        <CardContent>
          <div className="flex flex-wrap gap-3">
            {[
              { color: 'oklch(0.65_0.24_252)', label: 'Indigo' },
              { color: 'oklch(0.82_0.16_200)', label: 'Cyan' },
              { color: 'oklch(0.68_0.27_340)', label: 'Violet' },
              { color: 'oklch(0.74_0.18_155)', label: 'Grün' },
              { color: 'oklch(0.82_0.17_80)',  label: 'Amber' },
            ].map(({ color, label }) => (
              <button
                key={label}
                title={label}
                onClick={() => toast.info(`Akzent: ${label}`)}
                className="group relative h-8 w-8 rounded-full border-2 border-transparent hover:border-white transition-all duration-200 hover:scale-110"
                style={{ background: color }}
              >
                <span className="sr-only">{label}</span>
              </button>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

/* ─── Main page ──────────────────────────────────────────────────────────── */
export default function SettingsPage() {
  const [activeSection, setActiveSection] = useState('profile')
  const toast = useToast()

  const CONTENT: Record<string, React.ReactNode> = {
    profile:    <ProfileTab />,
    vehicles:   <VehiclesTab />,
    alerts:     <AlertsTab />,
    appearance: <AppearanceTab />,
    security:   (
      <Card padding="md">
        <CardTitle>Sicherheit & Datenschutz</CardTitle>
        <CardContent>
          <div className="flex flex-col gap-4">
            <Button variant="secondary" icon={<Shield />} onClick={() => toast.info('2FA aktivieren', 'Kommt in einer späteren Version.')}>
              Zwei-Faktor-Auth aktivieren
            </Button>
            <Button variant="secondary" onClick={() => toast.info('Passwort ändern')}>Passwort ändern</Button>
            <Button variant="danger" onClick={() => toast.warning('Konto löschen', 'Diese Aktion kann nicht rückgängig gemacht werden.')}>
              Konto löschen
            </Button>
          </div>
        </CardContent>
      </Card>
    ),
    billing: (
      <Card padding="md">
        <div className="flex items-center justify-between mb-4">
          <CardTitle>Aktueller Plan</CardTitle>
          <Badge variant="success">Kostenlos</Badge>
        </div>
        <p className="text-sm text-[var(--text-tertiary)] mb-4">Du nutzt TankPilot Free. Upgrade für erweiterte Statistiken und Ad-free Erlebnis.</p>
        <Button variant="primary" fullWidth onClick={() => toast.info('Upgrade', 'Premium kommt bald!')}>
          Auf Premium upgraden
        </Button>
      </Card>
    ),
    language: (
      <Card padding="md">
        <CardTitle>Sprache & Region</CardTitle>
        <CardContent>
          <div className="flex flex-col gap-4">
            <Select label="Sprache"><option>Deutsch</option><option>English</option><option>Français</option></Select>
            <Select label="Währung"><option>Euro (€)</option><option>CHF (Fr.)</option></Select>
            <Select label="Maßeinheit"><option>Liter (L)</option><option>Gallone (gal)</option></Select>
          </div>
        </CardContent>
      </Card>
    ),
  }

  return (
    <main className="min-h-screen pt-20">
      <div className="mx-auto max-w-6xl px-5 py-8 md:px-8">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">Einstellungen</h1>
          <p className="mt-1 text-sm text-[var(--text-tertiary)]">Verwalte dein Profil, Fahrzeuge und Präferenzen.</p>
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
                  onClick={() => toast.warning('Abgemeldet', 'Du wirst weitergeleitet…')}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-[oklch(0.65_0.24_25)] hover:bg-[oklch(0.65_0.24_25/0.08)] transition-colors w-full"
                >
                  <LogOut className="h-4 w-4 shrink-0" />
                  Abmelden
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
            {CONTENT[activeSection] ?? (
              <Card padding="md"><p className="text-[var(--text-tertiary)] text-sm">Inhalt folgt.</p></Card>
            )}
          </motion.div>
        </div>
      </div>
    </main>
  )
}
