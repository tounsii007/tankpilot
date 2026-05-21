import { motion, AnimatePresence } from 'framer-motion'
import { RotateCcw } from 'lucide-react'
import { Toggle } from '../ui'
import { BRAND_COLORS, type Brand } from './types'
import { useT } from '../../i18n/LocaleContext'

export type SortKey = 'price' | 'distance' | 'rating'

export interface FilterState {
  openOnly: boolean
  favoritesOnly: boolean
  maxDistance: number
  selectedBrands: Set<Brand>
  selectedAmenities: Set<string>
  sortKey: SortKey
}

const ALL_BRANDS: Brand[] = ['ARAL', 'Shell', 'BP', 'Esso', 'Jet', 'Total', 'Avia']
const ALL_AMENITIES = ['Shop', 'Café', 'Bistro', 'Waschanlage', 'Luft', 'WC', 'LKW', 'E-Ladestation', 'Restaurant']

interface FilterPanelProps {
  open: boolean
  filters: FilterState
  onChange: (next: FilterState) => void
  onReset: () => void
}

export function FilterPanel({ open, filters, onChange, onReset }: FilterPanelProps) {
  const t = useT()
  const toggleBrand = (b: Brand) => {
    const next = new Set(filters.selectedBrands)
    if (next.has(b)) next.delete(b)
    else next.add(b)
    onChange({ ...filters, selectedBrands: next })
  }

  const toggleAmenity = (a: string) => {
    const next = new Set(filters.selectedAmenities)
    if (next.has(a)) next.delete(a)
    else next.add(a)
    onChange({ ...filters, selectedAmenities: next })
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          className="overflow-hidden"
        >
          <div className="mb-4 rounded-2xl glass border border-[var(--border-default)]">
            <div className="grid grid-cols-1 gap-5 px-5 py-4 md:grid-cols-2 lg:grid-cols-3">
              {/* Quick toggles */}
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text-tertiary)] mb-2">{t('stations.quickFilters')}</p>
                <div className="flex flex-col gap-2">
                  <Toggle checked={filters.openOnly}      onChange={v => onChange({ ...filters, openOnly: v })}     label={t('stations.openOnly')}      size="sm" />
                  <Toggle checked={filters.favoritesOnly} onChange={v => onChange({ ...filters, favoritesOnly: v })} label={t('stations.favoritesOnly')} size="sm" />
                </div>
              </div>

              {/* Distance + sort */}
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text-tertiary)] mb-2">{t('stations.distAndSort')}</p>
                <div className="space-y-3">
                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <span className="text-xs text-[var(--text-secondary)]">{t('stations.maxDistance')}</span>
                      <span className="text-xs font-semibold text-[oklch(0.82_0.16_200)] tabular-nums">{filters.maxDistance} km</span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={20}
                      step={1}
                      value={filters.maxDistance}
                      onChange={e => onChange({ ...filters, maxDistance: Number(e.target.value) })}
                      className="w-full h-1.5 rounded-full bg-[var(--bg-elev-3)] appearance-none cursor-pointer
                                 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:w-3
                                 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-[oklch(0.65_0.24_252)]
                                 [&::-webkit-slider-thumb]:shadow-[0_0_8px_oklch(0.65_0.24_252/0.5)]
                                 [&::-moz-range-thumb]:h-3 [&::-moz-range-thumb]:w-3 [&::-moz-range-thumb]:rounded-full
                                 [&::-moz-range-thumb]:bg-[oklch(0.65_0.24_252)] [&::-moz-range-thumb]:border-0"
                    />
                  </div>
                  <div className="flex items-center gap-1">
                    {([
                      { key: 'price'    as const, label: t('stations.sortPrice') },
                      { key: 'distance' as const, label: t('stations.sortDistance') },
                      { key: 'rating'   as const, label: t('stations.sortRating') },
                    ]).map(({ key, label }) => (
                      <button
                        key={key}
                        onClick={() => onChange({ ...filters, sortKey: key })}
                        className={`flex-1 rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition-all ${
                          filters.sortKey === key
                            ? 'bg-[oklch(0.65_0.24_252/0.15)] text-[oklch(0.82_0.16_200)] border border-[oklch(0.65_0.24_252/0.3)]'
                            : 'border border-transparent text-[var(--text-tertiary)] hover:text-[var(--text-primary)] hover:bg-[var(--border-subtle)]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Brand chips */}
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text-tertiary)] mb-2">{t('stations.brands')}</p>
                <div className="flex flex-wrap gap-1.5">
                  {ALL_BRANDS.map(b => {
                    const active = filters.selectedBrands.has(b)
                    return (
                      <button
                        key={b}
                        onClick={() => toggleBrand(b)}
                        className={`flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-medium transition-all ${
                          active
                            ? 'border-transparent text-white'
                            : 'border-[var(--border-default)] text-[var(--text-tertiary)] hover:text-[var(--text-primary)]'
                        }`}
                        style={active ? { background: BRAND_COLORS[b], color: b === 'Shell' ? '#1f2937' : '#fff' } : {}}
                      >
                        <span className="h-1.5 w-1.5 rounded-full" style={{ background: active ? 'currentColor' : BRAND_COLORS[b] }} />
                        {b}
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Amenities */}
              <div className="md:col-span-2 lg:col-span-3">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text-tertiary)] mb-2">{t('stations.amenities')}</p>
                <div className="flex flex-wrap gap-1.5">
                  {ALL_AMENITIES.map(a => {
                    const active = filters.selectedAmenities.has(a)
                    return (
                      <button
                        key={a}
                        onClick={() => toggleAmenity(a)}
                        className={`rounded-lg border px-2 py-1 text-[11px] font-medium transition-all ${
                          active
                            ? 'border-[oklch(0.65_0.24_252/0.4)] bg-[oklch(0.65_0.24_252/0.15)] text-[oklch(0.82_0.16_200)]'
                            : 'border-[var(--border-default)] text-[var(--text-tertiary)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {a}
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>

            {/* Footer with reset */}
            <div className="flex items-center justify-between border-t border-[var(--border-subtle)] px-5 py-2.5">
              <p className="text-[10px] text-[var(--text-disabled)]">
                {t('stations.activeFilters', {
                  count: filters.selectedBrands.size + filters.selectedAmenities.size + (filters.openOnly ? 1 : 0) + (filters.favoritesOnly ? 1 : 0),
                })}
              </p>
              <button
                onClick={onReset}
                className="flex items-center gap-1 text-[11px] font-medium text-[var(--text-tertiary)] hover:text-[var(--text-primary)] transition-colors"
              >
                <RotateCcw className="h-3 w-3" />
                {t('stations.reset')}
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
