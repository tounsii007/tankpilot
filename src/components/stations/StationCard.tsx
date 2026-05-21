import { motion } from 'framer-motion'
import {
  MapPin, TrendingDown, TrendingUp, Minus, Navigation, Star,
  Clock, Bell, Heart, Share2, Sparkles,
} from 'lucide-react'
import { Badge, Button, useToast } from '../ui'
import { Sparkline } from './Sparkline'
import { BRAND_COLORS, type Station, type FuelType } from './types'
import { useT } from '../../i18n/LocaleContext'

interface StationCardProps {
  station: Station
  fuelType: FuelType
  selected: boolean
  hovered: boolean
  isCheapest: boolean
  onSelect: (s: Station) => void
  onHover: (s: Station | null) => void
  onToggleFavorite: (id: string) => void
}

export function StationCard({
  station: s, fuelType, selected, hovered, isCheapest, onSelect, onHover, onToggleFavorite,
}: StationCardProps) {
  const price = s.prices[fuelType]
  const toast = useToast()
  const t = useT()

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97 }}
      transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
      onClick={() => onSelect(s)}
      onMouseEnter={() => onHover(s)}
      onMouseLeave={() => onHover(null)}
      className={`group relative cursor-pointer overflow-hidden rounded-2xl glass border transition-all duration-200 ${
        selected
          ? 'border-[oklch(0.65_0.24_252/0.6)] shadow-[0_0_0_3px_oklch(0.65_0.24_252/0.15),0_8px_24px_-8px_oklch(0.65_0.24_252/0.4)]'
          : hovered
            ? 'border-[var(--border-strong)] shadow-[0_8px_24px_-8px_oklch(0_0_0/0.4)] -translate-y-px'
            : 'border-[var(--border-subtle)] hover:border-[var(--border-default)]'
      }`}
    >
      {/* Brand stripe */}
      <div className="absolute left-0 top-0 bottom-0 w-1 rounded-l-2xl" style={{ background: BRAND_COLORS[s.brand] }} />

      {/* Cheapest tag */}
      {isCheapest && (
        <div className="absolute right-0 top-0 z-10 flex items-center gap-0.5 rounded-bl-xl rounded-tr-2xl bg-[oklch(0.74_0.18_155)] px-2 py-0.5 text-[10px] font-bold text-white shadow-md">
          <Sparkles className="h-2.5 w-2.5" />
          GÜNSTIGSTE
        </div>
      )}

      <div className="px-5 py-4 pl-6">
        {/* Top row */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 mb-0.5">
              {!s.isOpen ? (
                <Badge variant="danger" size="sm" dot>Geschlossen</Badge>
              ) : (
                <Badge variant="success" size="sm" dot>Offen</Badge>
              )}
              {s.isFavorite && (
                <Heart className="h-3 w-3 fill-[oklch(0.68_0.27_340)] text-[oklch(0.68_0.27_340)]" />
              )}
            </div>
            <p className="truncate font-semibold text-[var(--text-primary)]">{s.name}</p>
            <p className="mt-0.5 flex items-center gap-1 text-xs text-[var(--text-tertiary)]">
              <MapPin className="h-3 w-3 shrink-0" />
              {s.address} · {s.postalCode}
            </p>
          </div>

          {/* Price + sparkline */}
          <div className="text-right shrink-0">
            <div className="flex items-end justify-end gap-1">
              <span
                className="text-2xl font-extrabold tabular-nums leading-none"
                style={{ color: isCheapest ? 'oklch(0.74 0.18 155)' : 'var(--text-primary)' }}
              >
                {price.toFixed(3)}
              </span>
              <span className="text-[10px] text-[var(--text-tertiary)] mb-0.5">€/L</span>
            </div>
            <div className="mt-1 flex items-center justify-end gap-1.5">
              <Sparkline data={s.priceHistory} width={50} height={14} />
              <div className="flex items-center gap-0.5">
                {s.priceChange === 'down' && <TrendingDown className="h-3 w-3 text-[oklch(0.74_0.18_155)]" />}
                {s.priceChange === 'up'   && <TrendingUp   className="h-3 w-3 text-[oklch(0.65_0.24_25)]" />}
                {s.priceChange === 'stable' && <Minus className="h-3 w-3 text-[var(--text-disabled)]" />}
                <span className={`text-[10px] font-medium tabular-nums ${
                  s.priceTrendPct < 0 ? 'text-[oklch(0.74_0.18_155)]' :
                  s.priceTrendPct > 0 ? 'text-[oklch(0.65_0.24_25)]' : 'text-[var(--text-disabled)]'
                }`}>
                  {s.priceTrendPct > 0 ? '+' : ''}{s.priceTrendPct.toFixed(1)}%
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Mid row — meta */}
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
          <span className="flex items-center gap-1 text-[var(--text-tertiary)]">
            <Navigation className="h-3 w-3" />
            <span className="tabular-nums">{s.distance} km</span>
          </span>
          <span className="flex items-center gap-1 text-[var(--text-tertiary)]">
            <Star className="h-3 w-3 fill-[oklch(0.82_0.17_80)] text-[oklch(0.82_0.17_80)]" />
            <span className="tabular-nums">{s.rating}</span>
            <span className="text-[var(--text-disabled)]">({s.reviewCount})</span>
          </span>
          <span className="flex items-center gap-1 text-[var(--text-tertiary)]">
            <Clock className="h-3 w-3" />
            <span className="truncate max-w-[140px]">{s.openingHours}</span>
          </span>
          <span className="text-[10px] text-[var(--text-disabled)] ml-auto">
            {s.lastUpdated}
          </span>
        </div>

        {/* Bottom row — amenities + actions */}
        <div className="mt-2 flex items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1 flex-1 min-w-0">
            {s.amenities.slice(0, 4).map(a => (
              <span
                key={a}
                className="rounded bg-[var(--bg-elev-3)] px-1.5 py-0.5 text-[10px] text-[var(--text-tertiary)]"
              >
                {a}
              </span>
            ))}
            {s.amenities.length > 4 && (
              <span className="rounded bg-[var(--bg-elev-3)] px-1.5 py-0.5 text-[10px] text-[var(--text-disabled)]">
                +{s.amenities.length - 4}
              </span>
            )}
          </div>

          {/* Quick actions */}
          <div className="flex items-center gap-0.5 shrink-0">
            <button
              onClick={(e) => { e.stopPropagation(); onToggleFavorite(s.id); toast.success(s.isFavorite ? 'Aus Favoriten entfernt' : 'Zu Favoriten hinzugefügt', s.name) }}
              className={`flex h-7 w-7 items-center justify-center rounded-lg transition-all hover:bg-[var(--border-subtle)] ${
                s.isFavorite ? 'text-[oklch(0.68_0.27_340)]' : 'text-[var(--text-disabled)] hover:text-[var(--text-secondary)]'
              }`}
              aria-label="Favorit"
            >
              <Heart className={`h-3.5 w-3.5 ${s.isFavorite ? 'fill-current' : ''}`} />
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); toast.info(t('toast.priceAlertSet'), t('toast.priceAlertSetBody', { station: s.name })) }}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-disabled)] hover:bg-[var(--border-subtle)] hover:text-[var(--text-secondary)] transition-all"
              aria-label="Preisalarm"
            >
              <Bell className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); navigator.clipboard?.writeText(`${s.name} — ${s.address}`); toast.success(t('toast.copied'), t('toast.copiedLocation')) }}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-disabled)] hover:bg-[var(--border-subtle)] hover:text-[var(--text-secondary)] transition-all"
              aria-label="Teilen"
            >
              <Share2 className="h-3.5 w-3.5" />
            </button>
            <Button
              variant="primary"
              size="xs"
              icon={<Navigation />}
              onClick={(e) => {
                e.stopPropagation()
                toast.success(t('toast.routeStarted'), t('toast.routeStartedBody', { station: s.name }))
              }}
            >
              Route
            </Button>
          </div>
        </div>
      </div>
    </motion.div>
  )
}
