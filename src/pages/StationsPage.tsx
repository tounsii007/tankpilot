import { useState, useMemo, lazy, Suspense } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Search, SlidersHorizontal, TrendingDown, X, Filter, ArrowUpDown, MapPin,
} from 'lucide-react'
import { Input, Button, Skeleton } from '../components/ui'
import { StationCard } from '../components/stations/StationCard'
import { StationDetailPanel } from '../components/stations/StationDetailPanel'
import { FilterPanel, type FilterState } from '../components/stations/FilterPanel'
import { STATIONS, USER_LOCATION } from '../components/stations/data'
import { useTheme } from '../contexts/ThemeContext'
import { useT } from '../i18n/LocaleContext'
import type { FuelType, Station } from '../components/stations/types'

const InteractiveMap = lazy(() => import('../components/stations/InteractiveMap'))

const DEFAULT_FILTERS: FilterState = {
  openOnly: false,
  favoritesOnly: false,
  maxDistance: 5,
  selectedBrands: new Set(),
  selectedAmenities: new Set(),
  sortKey: 'price',
}

export default function StationsPage() {
  const [stations, setStations] = useState(STATIONS)
  const [query, setQuery] = useState('')
  const [fuelType, setFuelType] = useState<FuelType>('e10')
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS)
  const [showFilters, setShowFilters] = useState(false)
  const [selected, setSelected] = useState<Station | null>(null)
  const [hovered, setHovered] = useState<Station | null>(null)

  const { resolved } = useTheme()
  const t = useT()

  /* ─── Filter + sort pipeline ─────────────────────────────────────────── */
  const filtered = useMemo(() => {
    let list = [...stations]
    if (query) {
      const q = query.toLowerCase()
      list = list.filter(x =>
        x.name.toLowerCase().includes(q) ||
        x.city.toLowerCase().includes(q) ||
        x.address.toLowerCase().includes(q) ||
        x.postalCode.includes(q)
      )
    }
    if (filters.openOnly) list = list.filter(x => x.isOpen)
    if (filters.favoritesOnly) list = list.filter(x => x.isFavorite)
    if (filters.selectedBrands.size > 0) list = list.filter(x => filters.selectedBrands.has(x.brand))
    if (filters.selectedAmenities.size > 0) list = list.filter(x =>
      [...filters.selectedAmenities].every(a => x.amenities.includes(a))
    )
    list = list.filter(x => x.distance <= filters.maxDistance)

    list.sort((a, b) => {
      if (filters.sortKey === 'price')    return a.prices[fuelType] - b.prices[fuelType]
      if (filters.sortKey === 'distance') return a.distance - b.distance
      return b.rating - a.rating
    })
    return list
  }, [stations, query, fuelType, filters])

  const cheapest = useMemo(() =>
    [...filtered].sort((a, b) => a.prices[fuelType] - b.prices[fuelType])[0],
    [filtered, fuelType]
  )

  const activeFilterCount =
    filters.selectedBrands.size +
    filters.selectedAmenities.size +
    (filters.openOnly ? 1 : 0) +
    (filters.favoritesOnly ? 1 : 0)

  const toggleFavorite = (id: string) => {
    setStations(prev => prev.map(s => s.id === id ? { ...s, isFavorite: !s.isFavorite } : s))
    setSelected(prev => prev && prev.id === id ? { ...prev, isFavorite: !prev.isFavorite } : prev)
  }

  return (
    <main className="min-h-screen pt-20 pb-20 md:pb-0">
      <div className="mx-auto max-w-7xl px-5 py-6 md:px-8">
        {/* Page header */}
        <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-[var(--text-primary)]">{t('stations.title')}</h1>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-[var(--text-tertiary)]">
              <MapPin className="h-3.5 w-3.5 text-[oklch(0.82_0.16_200)]" />
              München · {t('stations.gpsActive')}
              <span className="ml-2 inline-flex h-1.5 w-1.5 rounded-full bg-[oklch(0.74_0.18_155)] animate-pulse" />
            </p>
          </div>
          <p className="text-xs text-[var(--text-disabled)]">
            {t('stations.foundOf', { found: filtered.length, total: STATIONS.length })}
          </p>
        </div>

        {/* Search + filter bar */}
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <div className="flex-1 min-w-[200px]">
            <Input
              placeholder={t('stations.searchPlaceholder')}
              leftIcon={<Search />}
              value={query}
              onChange={e => setQuery(e.target.value)}
              rightIcon={query
                ? <button onClick={() => setQuery('')} className="cursor-pointer hover:text-[var(--text-primary)] transition-colors"><X className="h-3.5 w-3.5" /></button>
                : undefined}
            />
          </div>

          {/* Fuel type tabs */}
          <div className="flex items-center gap-1 glass rounded-xl p-1">
            {(['e10', 'e5', 'diesel'] as FuelType[]).map(f => (
              <button
                key={f}
                onClick={() => setFuelType(f)}
                className={`relative rounded-lg px-3 py-1.5 text-xs font-semibold transition-all duration-200 ${
                  fuelType === f
                    ? 'text-[var(--text-primary)]'
                    : 'text-[var(--text-tertiary)] hover:text-[var(--text-secondary)]'
                }`}
              >
                {fuelType === f && (
                  <motion.span
                    layoutId="fuel-pill"
                    className="absolute inset-0 rounded-lg bg-[var(--bg-elev-3)] shadow-sm"
                    transition={{ type: 'spring', stiffness: 500, damping: 35 }}
                  />
                )}
                <span className="relative">{f === 'diesel' ? 'Diesel' : f.toUpperCase()}</span>
              </button>
            ))}
          </div>

          <Button
            variant="secondary"
            size="md"
            icon={<SlidersHorizontal />}
            onClick={() => setShowFilters(v => !v)}
            className={showFilters || activeFilterCount > 0 ? 'border-[oklch(0.65_0.24_252/0.4)] text-[oklch(0.82_0.16_200)]' : ''}
          >
            {t('stations.filter')}
            {activeFilterCount > 0 && (
              <span className="ml-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[oklch(0.65_0.24_252)] px-1 text-[10px] font-bold text-white">
                {activeFilterCount}
              </span>
            )}
          </Button>
        </div>

        {/* Expandable filter panel */}
        <FilterPanel
          open={showFilters}
          filters={filters}
          onChange={setFilters}
          onReset={() => setFilters(DEFAULT_FILTERS)}
        />

        {/* Cheapest hint */}
        {cheapest && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-4 flex items-center gap-2.5 rounded-2xl bg-gradient-to-r from-[oklch(0.74_0.18_155/0.12)] via-[oklch(0.74_0.18_155/0.06)] to-transparent border border-[oklch(0.74_0.18_155/0.25)] px-4 py-2.5"
          >
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[oklch(0.74_0.18_155/0.2)]">
              <TrendingDown className="h-3.5 w-3.5 text-[oklch(0.74_0.18_155)]" />
            </div>
            <p className="text-sm text-[var(--text-secondary)]">
              {t('stations.cheapestHint')}: <span className="font-semibold text-[oklch(0.74_0.18_155)]">{cheapest.name}</span> · {' '}
              <span className="font-bold tabular-nums text-[oklch(0.74_0.18_155)]">{cheapest.prices[fuelType].toFixed(3)} €/L</span>{' '}
              · <span className="tabular-nums">{cheapest.distance} km</span>
            </p>
            <button
              onClick={() => setSelected(cheapest)}
              className="ml-auto text-xs font-semibold text-[oklch(0.74_0.18_155)] hover:underline shrink-0"
            >
              {t('stations.view')} →
            </button>
          </motion.div>
        )}

        {/* Split view */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,400px)_1fr]">
          {/* Left column: list + (optional) detail panel */}
          <div className="flex flex-col gap-3">
            {/* Detail panel — appears at the top when a station is selected */}
            <StationDetailPanel
              station={selected}
              fuelType={fuelType}
              onClose={() => setSelected(null)}
              onToggleFavorite={toggleFavorite}
            />

            {/* List meta */}
            <div className="flex items-center justify-between text-xs text-[var(--text-tertiary)]">
              <span><span className="font-semibold text-[var(--text-secondary)]">{filtered.length}</span> {t('stations.found')}</span>
              <div className="flex items-center gap-1">
                <ArrowUpDown className="h-3 w-3" />
                {t('stations.sortBy')}: {' '}
                {filters.sortKey === 'price' ? t('stations.sortPrice') : filters.sortKey === 'distance' ? t('stations.sortDistance') : t('stations.sortRating')}
              </div>
            </div>

            {/* Station list */}
            <div className="flex flex-col gap-2.5">
              <AnimatePresence mode="popLayout">
                {filtered.length === 0 ? (
                  <motion.div
                    key="empty"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="rounded-2xl glass px-6 py-12 text-center"
                  >
                    <Filter className="mx-auto mb-3 h-8 w-8 text-[var(--text-disabled)]" />
                    <p className="text-sm font-medium text-[var(--text-secondary)]">{t('stations.noResults')}</p>
                    <p className="mt-1 text-xs text-[var(--text-disabled)]">{t('stations.noResultsHint')}</p>
                    <Button variant="ghost" size="sm" className="mt-3" onClick={() => setFilters(DEFAULT_FILTERS)}>
                      {t('stations.reset')}
                    </Button>
                  </motion.div>
                ) : (
                  filtered.map(s => (
                    <StationCard
                      key={s.id}
                      station={s}
                      fuelType={fuelType}
                      selected={selected?.id === s.id}
                      hovered={hovered?.id === s.id && selected?.id !== s.id}
                      isCheapest={cheapest?.id === s.id}
                      onSelect={(st) => setSelected(prev => prev?.id === st.id ? null : st)}
                      onHover={setHovered}
                      onToggleFavorite={toggleFavorite}
                    />
                  ))
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* Right column: map */}
          <div className="h-[460px] lg:sticky lg:top-20 lg:h-[calc(100vh-180px)]">
            <Suspense
              fallback={<Skeleton className="h-full w-full" rounded="rounded-2xl" />}
            >
              <InteractiveMap
                stations={filtered}
                selected={selected}
                fuelType={fuelType}
                userLocation={USER_LOCATION}
                radius={filters.maxDistance}
                onSelect={(s) => setSelected(prev => prev?.id === s.id ? null : s)}
                isDark={resolved === 'dark'}
              />
            </Suspense>
          </div>
        </div>
      </div>
    </main>
  )
}
