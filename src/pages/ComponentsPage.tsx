import { useState } from 'react'
import { Search, Fuel, Bell, Star, ArrowRight, Settings, Trash2 } from 'lucide-react'
import {
  Button, Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter,
  Input, Textarea, Badge, Modal, Tabs, TabList, TabTrigger, TabContent,
  Spinner, Skeleton, Select, Toggle, useToast,
} from '../components/ui'

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-16">
      <h2 className="mb-6 text-xs font-semibold uppercase tracking-[0.18em] text-[oklch(0.65_0.24_252)]">{title}</h2>
      <div className="flex flex-wrap items-start gap-3">{children}</div>
    </section>
  )
}

export default function ComponentsPage() {
  const [modalOpen, setModalOpen] = useState(false)
  const [toggle1, setToggle1] = useState(true)
  const [toggle2, setToggle2] = useState(false)
  const toast = useToast()

  return (
    <main className="mx-auto max-w-6xl px-5 py-32 md:px-8">
      <div className="mb-12">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[oklch(0.65_0.24_252)] mb-2">Design System</p>
        <h1 className="text-3xl font-bold text-[var(--text-primary)]">Komponenten-Bibliothek</h1>
        <p className="mt-2 text-[var(--text-tertiary)]">Alle UI-Komponenten von TankPilot auf einen Blick.</p>
      </div>

      {/* Buttons */}
      <Section title="Buttons">
        <Button variant="primary" size="xl">Primary XL</Button>
        <Button variant="primary">Primary</Button>
        <Button variant="secondary">Secondary</Button>
        <Button variant="ghost">Ghost</Button>
        <Button variant="outline">Outline</Button>
        <Button variant="success">Erfolg</Button>
        <Button variant="danger">Gefahr</Button>
        <Button variant="primary" loading>Lädt…</Button>
        <Button variant="primary" icon={<Fuel />}>Mit Icon</Button>
        <Button variant="secondary" iconRight={<ArrowRight />}>Weiter</Button>
        <Button variant="primary" disabled>Deaktiviert</Button>
        <Button variant="primary" size="sm">Klein</Button>
        <Button variant="primary" size="xs">Sehr klein</Button>
      </Section>

      {/* Badges */}
      <Section title="Badges">
        <Badge>Standard</Badge>
        <Badge variant="success">Aktiv</Badge>
        <Badge variant="warning">Warnung</Badge>
        <Badge variant="danger">Fehler</Badge>
        <Badge variant="info">Info</Badge>
        <Badge variant="brand">Brand</Badge>
        <Badge variant="success" dot>Mit Punkt</Badge>
        <Badge variant="danger" dot size="sm">Klein</Badge>
      </Section>

      {/* Cards */}
      <Section title="Cards">
        <Card className="w-72">
          <CardHeader>
            <div>
              <CardTitle>Einfache Karte</CardTitle>
              <CardDescription>Beschreibungstext der Karte.</CardDescription>
            </div>
            <Badge variant="success" dot>Online</Badge>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-[var(--text-tertiary)]">Inhaltsbereich der Karte.</p>
          </CardContent>
          <CardFooter>
            <span className="text-xs text-[var(--text-disabled)]">Vor 2 Min.</span>
            <Button variant="ghost" size="sm">Details</Button>
          </CardFooter>
        </Card>

        <Card hover className="w-72">
          <CardTitle>Hover-Karte</CardTitle>
          <CardDescription>Bewege die Maus über diese Karte für den Hover-Effekt.</CardDescription>
        </Card>
      </Section>

      {/* Inputs */}
      <Section title="Inputs">
        <div className="flex w-full max-w-sm flex-col gap-4">
          <Input label="E-Mail" placeholder="deine@email.de" type="email" />
          <Input label="Suche" placeholder="Tankstelle suchen…" leftIcon={<Search />} />
          <Input label="Mit Fehler" placeholder="PLZ eingeben" error="Ungültige Postleitzahl." />
          <Input label="Deaktiviert" placeholder="Nicht editierbar" disabled />
          <Textarea label="Notiz" placeholder="Kommentar eingeben…" hint="Max. 500 Zeichen." />
          <Select label="Kraftstoffart">
            <option>E10</option>
            <option>E5</option>
            <option>Diesel</option>
            <option>Autogas</option>
          </Select>
        </div>
      </Section>

      {/* Toggles */}
      <Section title="Toggles">
        <Toggle checked={toggle1} onChange={setToggle1} label="Push-Benachrichtigungen" />
        <Toggle checked={toggle2} onChange={setToggle2} label="Dunkles Design" size="sm" />
        <Toggle checked={false} onChange={() => {}} label="Deaktiviert" disabled />
      </Section>

      {/* Tabs */}
      <Section title="Tabs">
        <div className="w-full max-w-lg">
          <Tabs defaultValue="overview" className="space-y-4">
            <TabList>
              <TabTrigger value="overview">Übersicht</TabTrigger>
              <TabTrigger value="stats" icon={<Star />}>Statistiken</TabTrigger>
              <TabTrigger value="settings" icon={<Settings />}>Einstellungen</TabTrigger>
            </TabList>
            <TabContent value="overview">
              <Card><p className="text-sm text-[var(--text-secondary)]">Übersichtsinhalt — Iteration 3 aktiv ✅</p></Card>
            </TabContent>
            <TabContent value="stats">
              <Card><p className="text-sm text-[var(--text-secondary)]">Statistikinhalt mit Recharts kommt in Iteration 5.</p></Card>
            </TabContent>
            <TabContent value="settings">
              <Card><p className="text-sm text-[var(--text-secondary)]">Einstellungen kommen in Iteration 6.</p></Card>
            </TabContent>
          </Tabs>
        </div>
      </Section>

      {/* Spinners & Skeleton */}
      <Section title="Spinners & Skeleton">
        <Spinner size="xs" />
        <Spinner size="sm" />
        <Spinner size="md" />
        <Spinner size="lg" color="oklch(0.74_0.18_155)" />
        <Spinner size="xl" color="oklch(0.68_0.27_340)" />
        <Skeleton className="h-10 w-32" />
        <Skeleton className="h-10 w-48" rounded="rounded-xl" />
        <Skeleton className="h-24 w-64" rounded="rounded-2xl" />
      </Section>

      {/* Toasts */}
      <Section title="Toasts">
        <Button variant="success" onClick={() => toast.success('Gespeichert!', 'Deine Änderungen wurden übernommen.')}>
          Erfolg-Toast
        </Button>
        <Button variant="danger" onClick={() => toast.error('Fehler', 'Verbindung fehlgeschlagen.')}>
          Fehler-Toast
        </Button>
        <Button variant="secondary" onClick={() => toast.info('Hinweis', 'Preise werden aktualisiert.')}>
          Info-Toast
        </Button>
        <Button variant="outline" onClick={() => toast.warning('Warnung', 'Tankstelle vorübergehend geschlossen.')}>
          Warn-Toast
        </Button>
      </Section>

      {/* Modal */}
      <Section title="Modal">
        <Button variant="primary" icon={<Bell />} onClick={() => setModalOpen(true)}>
          Modal öffnen
        </Button>
        <Modal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          title="Preisalarm einrichten"
          description="Wir benachrichtigen dich, wenn dieser Preis unterschritten wird."
        >
          <div className="flex flex-col gap-4">
            <Input label="Kraftstofftyp" defaultValue="E10" leftIcon={<Fuel />} />
            <Input label="Wunschpreis (€/L)" placeholder="z. B. 1.75" type="number" step="0.01" />
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="ghost" onClick={() => setModalOpen(false)}>Abbrechen</Button>
              <Button variant="primary" onClick={() => { setModalOpen(false); toast.success('Alarm gesetzt!', 'Du wirst benachrichtigt.') }}>
                Alarm aktivieren
              </Button>
            </div>
          </div>
        </Modal>
      </Section>
    </main>
  )
}
