import { useState, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  MapPin, Search, SlidersHorizontal, TrendingDown, TrendingUp,
  Navigation, Star, Clock, Fuel, ChevronDown, X, Filter, ArrowUpDown,
} from 'lucide-react'
import { Badge, Button, Input, Select, Toggle, Tabs, TabList, TabTrigger, TabContent, Card, useToast } from '../components/ui'

/* ─── Types ──────────────────────────────────────────────────────────────── */
interface Station {
  id: string
  name: string
  brand: 'ARAL' | 'Shell' | 'BP' | 'Esso' | 'Jet' | 'Total' | 'Avia'
  address: string
  city: string
  distance: number
  prices: { e5: number; e10: number; diesel: number }
  priceChange: 'up' | 'down' | 'stable'
  isOpen: boolean
  rating: number
  isFavorite: boolean
  amenities: string[]
  lastUpdated: string
}

/* ─── Mock data ──────────────────────────────────────────────────────────── */
const STATIONS: Station[] = [
  { id: '1', name: 'ARAL Hauptstraße', brand: 'ARAL', address: 'Hauptstraße 12', city: 'München', distance: 0.4, prices: { e5: 1.829, e10: 1.789, diesel: 1.699 }, priceChange: 'down', isOpen: true, rating: 4.7, isFavorite: true, amenities: ['Shop', 'Waschanlage', 'Luft'], lastUpdated: 'vor 3 Min.' },
  { id: '2', name: 'Shell V-Power Center', brand: 'Shell', address: 'Leopoldstraße 88', city: 'München', distance: 1.1, prices: { e5: 1.849, e10: 1.819, diesel: 1.719 }, priceChange: 'stable', isOpen: true, rating: 4.5, isFavorite: false, amenities: ['Shop', 'Café', 'Luft'], lastUpdated: 'vor 7 Min.' },
  { id: '3', name: 'BP Connect City', brand: 'BP', address: 'Maximilianstr. 3', city: 'München', distance: 2.3, prices: { e5: 1.859, e10: 1.832, diesel: 1.729 }, priceChange: 'up', isOpen: true, rating: 4.2, isFavorite: false, amenities: ['Shop', 'Luft', 'LKW'], lastUpdated: 'vor 12 Min.' },
  { id: '4', name: 'Esso Autobahn', brand: 'Esso', address: 'A9 Ausfahrt Nord', city: 'München', distance: 3.8, prices: { e5: 1.899, e10: 1.869, diesel: 1.759 }, priceChange: 'up', isOpen: true, rating: 3.9, isFavorite: false, amenities: ['Shop', 'Restaurant', 'Luft', 'LKW'], lastUpdated: 'vor 5 Min.' },
  { id: '5', name: 'Jet Budget Station', brand: 'Jet', address: 'Arnulfstraße 67', city: 'München', distance: 0.9, prices: { e5: 1.799, e10: 1.769, diesel: 1.679 }, priceChange: 'down', isOpen: false, rating: 4.0, isFavorite: false, amenities: ['Luft'], lastUpdated: 'vor 18 Min.' },
  { id: '6', name: 'TotalEnergies Express', brand: 'Total', address: 'Schleißheimer Str. 5', city: 'München', distance: 1.7, prices: { e5: 1.839, e10: 1.809, diesel: 1.709 }, priceChange: 'stable', isOpen: true, rating: 4.3, isFavorite: true, amenities: ['Shop', 'Waschanlage'], lastUpdated: 'vor 9 Min.' },
]

const BRAND_COLORS: Record<string, string> = {
  ARAL: '#004F9E', Shell: '#FBCE07', BP: '#009B3A', Esso: '#CC0033', Jet: '#E30614', Total: '#D0021B', Avia: '#E85B11',
}

type SortKey = 'price' | 'distance' | 'rating'
type FuelType = 'e10' | 'e5' | 'diesel'

/* ─── Station Card ───────────────────────────────────────────────────────── */
function StationCard({ station, fuelType, onSelect, selected }: {
  station: Station; fuelType: FuelType; onSelect: (s: Station) => void; selected: boolean
}) {
  const price = station.prices[fuelType]
  const toast = useToast()

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97 }}
      transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
      onClick={() => onSelect(station)}
      className={`relative cursor-pointer overflow-hidden rounded-2xl glass border transition-all duration-200 hover:border-[var(--border-strong)] ${
        selected ? 'border-[oklch(0.65_0.24_252/0.6)] shadow-[0_0_0_3px_oklch(0.65_0.24_252/0.15)]' : ''
      }`}
    >
      {/* Brand stripe */}
      <div className="absolute left-0 top-0 bottom-0 w-1 rounded-l-2xl" style={{ background: BRAND_COLORS[station.brand] }} />

      <div className="px-5 py-4 pl-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-0.5">
              {!station.isOpen && <Badge variant="danger" size="sm">Geschlossen</Badge>}
              {station.isFavorite && <Star className="h-3 w-3 fill-[oklch(0.82_0.17_80)] text-[oklch(0.82_0.17_80)]" />}
            </div>
            <p className="truncate font-semibold text-[var(--text-primary)]">{station.name}</p>
            <p className="mt-0.5 flex items-center gap-1 text-xs text-[var(--text-tertiary)]">
              <MapPin className="h-3 w-3 shrink-0" />
              {station.address} · {station.city}
            </p>
          </div>

          <div className="text-right shrink-0">
            <div className="flex items-center gap-1 justify-end">
              <span className="text-2xl font-extrabold tabular-nums text-[var(--text-primary)]">
                {price.toFixed(3)}
              </span>
              <span className="text-xs text-[var(--text-tertiary)] self-end mb-0.5">€/L</span>
              {station.priceChange === 'down' && <TrendingDown className="h-3.5 w-3.5 text-[oklch(0.74_0.18_155)] ml-1" />}
              {station.priceChange === 'up'   && <TrendingUp   className="h-3.5 w-3.5 text-[oklch(0.65_0.24_25)] ml-1" />}
            </div>
            <p className="text-xs text-[var(--text-disabled)]">{station.lastUpdated}</p>
          </div>
        </div>

        <div className="mt-3 flex items-center gap-3 text-xs text-[var(--text-tertiary)]">
          <span className="flex items-center gap-1">
            <Navigation className="h-3 w-3" />
            {station.distance} km
          </span>
          <span className="flex items-center gap-1">
            <Star className="h-3 w-3 fill-[oklch(0.82_0.17_80)] text-[oklch(0.82_0.17_80)]" />
            {station.rating}
          </span>
          <div className="flex gap-1">
            {station.amenities.slice(0, 3).map(a => (
              <span key={a} className="rounded bg-[var(--bg-elev-3)] px-1.5 py-0.5 text-[10px]">{a}</span>
            ))}
          </div>
          <Button
            variant="ghost"
            size="xs"
            className="ml-auto"
            onClick={(e) => {
              e.stopPropagation()
              toast.success('Route gestartet', `Navigation zu ${station.name} gestartet.`)
            }}
            icon={<Navigation />}
          >
            Route
          </Button>
        </div>
      </div>
    </motion.div>
  )
}

/* ─── Map placeholder ────────────────────────────────────────────────────── */
function MapPlaceholder({ stations, selected }: { stations: Station[]; selected: Station | null }) {
  return (
    <div className="relative h-full w-full overflow-hidden rounded-2xl glass">
      {/* Grid pseudo-map background */}
      <div className="absolute inset-0 bg-[var(--bg-elev-2)]">
        <div className="absolute inset-0 bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2240%22 height=%2240%22><path d=%22M40 0H0v40%22 fill=%22none%22 stroke=%22oklch(1_0_0/0.04)%22 stroke-width=%221%22/></svg>')] bg-[size:40px_40px]" />
        {/* Simulated streets */}
        <svg className="absolute inset-0 w-full h-full opacity-20" viewBox="0 0 400 400">
          <path d="M0 200 Q100 180 200 200 Q300 220 400 200" stroke="oklch(0.82_0.16_200)" strokeWidth="4" fill="none" />
          <path d="M200 0 Q180 100 200 200 Q220 300 200 400" stroke="oklch(0.82_0.16_200)" strokeWidth="3" fill="none" />
          <path d="M0 300 Q150 280 280 320 Q360 340 400 310" stroke="oklch(0.65_0.24_252)" strokeWidth="2" fill="none" />
          <path d="M100 0 Q80 150 120 250" stroke="oklch(0.65_0.24_252)" strokeWidth="1.5" fill="none" />
          <path d="M300 50 Q320 180 280 350" stroke="oklch(0.65_0.24_252)" strokeWidth="1.5" fill="none" />
        </svg>

        {/* Station pins */}
        {stations.map((s, i) => {
          const x = 15 + (i * 67) % 72
          const y = 20 + (i * 53) % 60
          const isSelected = selected?.id === s.id
          return (
            <motion.div
              key={s.id}
              animate={isSelected ? { scale: 1.3 } : { scale: 1 }}
              transition={{ type: 'spring', stiffness: 400, damping: 25 }}
              className="absolute"
              style={{ left: `${x}%`, top: `${y}%`, transform: 'translate(-50%,-100%)' }}
            >
              <div className={`relative flex flex-col items-center`}>
                <div
                  className={`flex h-8 w-8 items-center justify-center rounded-full border-2 border-white shadow-lg transition-all ${isSelected ? 'scale-110' : ''}`}
                  style={{ background: BRAND_COLORS[s.brand] }}
                >
                  <Fuel className="h-3.5 w-3.5 text-white" />
                </div>
                {isSelected && (
                  <motion.div
                    initial={{ opacity: 0, y: -4, scale: 0.9 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    className="absolute bottom-10 left-1/2 -translate-x-1/2 w-32 rounded-xl glass-strong px-2.5 py-1.5 text-center shadow-lg"
                  >
                    <p className="text-[10px] font-semibold text-[var(--text-primary)] truncate">{s.name}</p>
                    <p className="text-[10px] text-[oklch(0.74_0.18_155)] font-bold">
                      {s.prices.e10.toFixed(3)} €/L
                    </p>
                  </motion.div>
                )}
                <div className="h-1.5 w-1 bg-[var(--text-disabled)] rounded-b" />
              </div>
            </motion.div>
          )
        })}

        {/* User location */}
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
          <div className="relative">
            <div className="absolute inset-0 rounded-full bg-[oklch(0.65_0.24_252/0.2)] animate-ping" style={{ width: 32, height: 32, margin: -8 }} />
            <div className="h-4 w-4 rounded-full bg-[oklch(0.65_0.24_252)] border-2 border-white shadow-[0_0_12px_oklch(0.65_0.24_252/0.6)]" />
          </div>
        </div>
      </div>

      {/* Map controls */}
      <div className="absolute top-3 right-3 flex flex-col gap-1.5">
        {['+', '−', '⊙'].map((btn) => (
          <button key={btn} className="flex h-8 w-8 items-center justify-center rounded-lg glass text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors">
            {btn}
          </button>
        ))}
      </div>

      {/* Badge */}
      <div className="absolute bottom-3 left-3 glass rounded-full px-3 py-1">
        <p className="text-[10px] text-[var(--text-tertiary)]">
          {stations.length} Tankstellen in der Nähe
        </p>
      </div>
    </div>
  )
}

/* ─── Main Page ──────────────────────────────────────────────────────────── */
export default function StationsPage() {
  const [query, setQuery] = useState('')
  const [fuelType, setFuelType] = useState<FuelType>('e10')
  const [sortKey, setSortKey] = useState<SortKey>('price')
  const [openOnly, setOpenOnly] = useState(false)
  const [showFilters, setShowFilters] = useState(false)
  const [selected, setSelected] = useState<Station | null>(null)
  const [maxDist, setMaxDist] = useState(5)

  const filtered = useMemo(() => {
    let s = [...STATIONS]
    if (query) s = s.filter(x =>
      x.name.toLowerCase().includes(query.toLowerCase()) ||
      x.city.toLowerCase().includes(query.toLowerCase()) ||
      x.address.toLowerCase().includes(query.toLowerCase())
    )
    if (openOnly) s = s.filter(x => x.isOpen)
    s = s.filter(x => x.distance <= maxDist)
    s.sort((a, b) => {
      if (sortKey === 'price')    return a.prices[fuelType] - b.prices[fuelType]
      if (sortKey === 'distance') return a.distance - b.distance
      return b.rating - a.rating
    })
    return s
  }, [query, fuelType, sortKey, openOnly, maxDist])

  const cheapest = filtered[0]

  return (
    <main className="min-h-screen pt-20">
      <div className="mx-auto max-w-7xl px-5 py-6 md:px-8">
        {/* Page header */}
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">Tankstellen finden</h1>
          <p className="mt-1 text-sm text-[var(--text-tertiary)]">München · GPS-Standort aktiv</p>
        </div>

        {/* Search + filter bar */}
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <div className="flex-1 min-w-[200px]">
            <Input
              placeholder="Name, Adresse oder PLZ suchen…"
              leftIcon={<Search />}
              value={query}
              onChange={e => setQuery(e.target.value)}
              rightIcon={query ? <button onClick={() => setQuery('')}><X className="h-3.5 w-3.5 cursor-pointer hover:text-[var(--text-primary)] transition-colors" /></button> : undefined}
            />
          </div>

          {/* Fuel type tabs */}
          <div className="flex items-center gap-1 glass rounded-xl p-1">
            {(['e10', 'e5', 'diesel'] as FuelType[]).map(f => (
              <button
                key={f}
                onClick={() => setFuelType(f)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all duration-200 ${
                  fuelType === f
                    ? 'bg-[var(--bg-elev-3)] text-[var(--text-primary)] shadow-sm'
                    : 'text-[var(--text-tertiary)] hover:text-[var(--text-secondary)]'
                }`}
              >
                {f.toUpperCase()}
              </button>
            ))}
          </div>

          <Button
            variant="secondary"
            size="md"
            icon={<SlidersHorizontal />}
            onClick={() => setShowFilters(v => !v)}
            className={showFilters ? 'border-[oklch(0.65_0.24_252/0.4)] text-[oklch(0.82_0.16_200)]' : ''}
          >
            Filter
          </Button>
        </div>

        {/* Filter panel */}
        <AnimatePresence>
          {showFilters && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.22 }}
              className="overflow-hidden"
            >
              <div className="mb-4 flex flex-wrap items-center gap-6 rounded-2xl glass px-5 py-4">
                <Toggle checked={openOnly} onChange={setOpenOnly} label="Nur geöffnete" size="sm" />
                <div className="flex items-center gap-2">
                  <span className="text-xs text-[var(--text-tertiary)]">Max. Distanz:</span>
                  <div className="flex items-center gap-1">
                    {[1, 2, 5, 10].map(d => (
                      <button
                        key={d}
                        onClick={() => setMaxDist(d)}
                        className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-all ${
                          maxDist === d
                            ? 'bg-[oklch(0.65_0.24_252/0.2)] text-[oklch(0.82_0.16_200)]'
                            : 'text-[var(--text-tertiary)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {d} km
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-[var(--text-tertiary)]">Sortieren:</span>
                  <div className="flex items-center gap-1">
                    {[
                      { key: 'price' as SortKey, label: 'Preis' },
                      { key: 'distance' as SortKey, label: 'Distanz' },
                      { key: 'rating' as SortKey, label: 'Bewertung' },
                    ].map(({ key, label }) => (
                      <button
                        key={key}
                        onClick={() => setSortKey(key)}
                        className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-all ${
                          sortKey === key
                            ? 'bg-[oklch(0.65_0.24_252/0.2)] text-[oklch(0.82_0.16_200)]'
                            : 'text-[var(--text-tertiary)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Cheapest hint */}
        {cheapest && (
          <div className="mb-4 flex items-center gap-2.5 rounded-2xl bg-[oklch(0.74_0.18_155/0.08)] border border-[oklch(0.74_0.18_155/0.2)] px-4 py-2.5">
            <TrendingDown className="h-4 w-4 shrink-0 text-[oklch(0.74_0.18_155)]" />
            <p className="text-sm text-[var(--text-secondary)]">
              Günstigste Option: <span className="font-semibold text-[oklch(0.74_0.18_155)]">{cheapest.name}</span> mit{' '}
              <span className="font-semibold text-[oklch(0.74_0.18_155)]">{cheapest.prices[fuelType].toFixed(3)} €/L</span>{' '}
              — {cheapest.distance} km entfernt.
            </p>
          </div>
        )}

        {/* Split view */}
        <div className="flex flex-col gap-4 lg:flex-row">
          {/* Station list */}
          <div className="flex-1 space-y-2.5 lg:max-w-md">
            <div className="flex items-center justify-between mb-1">
              <p className="text-xs text-[var(--text-tertiary)]">
                <span className="font-medium text-[var(--text-secondary)]">{filtered.length}</span> Tankstellen gefunden
              </p>
              <div className="flex items-center gap-1 text-xs text-[var(--text-tertiary)]">
                <ArrowUpDown className="h-3 w-3" />
                {sortKey === 'price' ? 'Preis' : sortKey === 'distance' ? 'Distanz' : 'Bewertung'}
              </div>
            </div>

            <AnimatePresence mode="popLayout">
              {filtered.length === 0 ? (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="rounded-2xl glass px-6 py-12 text-center"
                >
                  <Filter className="mx-auto mb-3 h-8 w-8 text-[var(--text-disabled)]" />
                  <p className="text-sm font-medium text-[var(--text-secondary)]">Keine Tankstellen gefunden</p>
                  <p className="mt-1 text-xs text-[var(--text-disabled)]">Passe deine Filter an.</p>
                </motion.div>
              ) : (
                filtered.map(s => (
                  <StationCard
                    key={s.id}
                    station={s}
                    fuelType={fuelType}
                    onSelect={setSelected}
                    selected={selected?.id === s.id}
                  />
                ))
              )}
            </AnimatePresence>
          </div>

          {/* Map */}
          <div className="h-[400px] flex-1 lg:h-[calc(100vh-220px)] lg:sticky lg:top-20">
            <MapPlaceholder stations={filtered} selected={selected} />
          </div>
        </div>
      </div>
    </main>
  )
}
