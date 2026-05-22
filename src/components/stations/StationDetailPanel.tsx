import { motion, AnimatePresence } from 'framer-motion'
import {
  X, Navigation, Bell, Heart, Share2, Star,
  TrendingDown, TrendingUp, Clock, CreditCard, Smartphone, Banknote, Wifi,
} from 'lucide-react'
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts'
import { Button, Badge, useToast } from '../ui'
import { BRAND_COLORS, type Station, type FuelType } from './types'
import { useT } from '../../i18n/LocaleContext'

interface StationDetailPanelProps {
  station: Station | null
  fuelType: FuelType
  onClose: () => void
  onToggleFavorite: (id: string) => void
}

const PAYMENT_ICONS = {
  Card: CreditCard,
  Cash: Banknote,
  App:  Smartphone,
  NFC:  Wifi,
}

export function StationDetailPanel({ station, fuelType, onClose, onToggleFavorite }: StationDetailPanelProps) {
  const toast = useToast()
  const t = useT()

  return (
    <AnimatePresence>
      {station && (
        <motion.div
          initial={{ opacity: 0, y: 16, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.98 }}
          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          className="overflow-hidden rounded-2xl glass-strong shadow-[0_24px_64px_-12px_oklch(0_0_0/0.5)]"
        >
          {/* Header with brand color */}
          <div
            className="relative px-5 py-4"
            style={{
              background: `linear-gradient(135deg, ${BRAND_COLORS[station.brand]}22, ${BRAND_COLORS[station.brand]}05)`,
              borderBottom: `1px solid ${BRAND_COLORS[station.brand]}30`,
            }}
          >
            <button
              onClick={onClose}
              className="absolute right-3 top-3 flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-tertiary)] hover:bg-[var(--border-subtle)] hover:text-[var(--text-primary)] transition-colors"
              aria-label="Schließen"
            >
              <X className="h-3.5 w-3.5" />
            </button>

            <div className="flex items-start gap-3">
              <div
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white text-xs font-bold"
                style={{ background: BRAND_COLORS[station.brand] }}
              >
                {station.brand.slice(0, 2)}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-bold text-[var(--text-primary)] truncate">{station.name}</p>
                <p className="mt-0.5 text-xs text-[var(--text-tertiary)]">
                  {station.address}, {station.postalCode} {station.city}
                </p>
                <div className="mt-1.5 flex items-center gap-2">
                  <div className="flex items-center gap-1">
                    <Star className="h-3 w-3 fill-[oklch(0.82_0.17_80)] text-[oklch(0.82_0.17_80)]" />
                    <span className="text-xs font-medium text-[var(--text-secondary)]">{station.rating}</span>
                    <span className="text-[10px] text-[var(--text-disabled)]">({station.reviewCount})</span>
                  </div>
                  <span className="text-[10px] text-[var(--text-disabled)]">·</span>
                  <span className="text-xs text-[var(--text-tertiary)]">{station.distance} km</span>
                  <span className="text-[10px] text-[var(--text-disabled)]">·</span>
                  {station.isOpen
                    ? <Badge variant="success" size="sm" dot>Offen</Badge>
                    : <Badge variant="danger"  size="sm" dot>Geschlossen</Badge>}
                </div>
              </div>
            </div>
          </div>

          {/* Body */}
          <div className="p-5">
            {/* All fuel prices */}
            <div className="grid grid-cols-3 gap-2">
              {(['e10', 'e5', 'diesel'] as FuelType[]).map(f => (
                <div
                  key={f}
                  className={`rounded-xl border p-3 ${f === fuelType
                    ? 'border-[oklch(0.65_0.24_252/0.4)] bg-[oklch(0.65_0.24_252/0.08)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-elev-2)]'}`}
                >
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text-tertiary)]">{f.toUpperCase()}</p>
                  <p className="mt-1 text-lg font-extrabold tabular-nums text-[var(--text-primary)]">
                    {station.prices[f].toFixed(3)}
                  </p>
                  <p className="text-[10px] text-[var(--text-disabled)]">€/Liter</p>
                </div>
              ))}
            </div>

            {/* Price trend chart */}
            <div className="mt-4">
              <div className="mb-2 flex items-center justify-between">
                <p className="text-xs font-semibold text-[var(--text-secondary)]">
                  Preisverlauf (letzte 24h, {fuelType.toUpperCase()})
                </p>
                <div className={`flex items-center gap-0.5 text-xs font-medium ${
                  station.priceTrendPct < 0 ? 'text-[oklch(0.74_0.18_155)]' :
                  station.priceTrendPct > 0 ? 'text-[oklch(0.65_0.24_25)]' :
                  'text-[var(--text-disabled)]'
                }`}>
                  {station.priceTrendPct < 0 ? <TrendingDown className="h-3 w-3" />
                    : station.priceTrendPct > 0 ? <TrendingUp className="h-3 w-3" />
                    : null}
                  {station.priceTrendPct > 0 ? '+' : ''}{station.priceTrendPct.toFixed(1)}%
                </div>
              </div>
              <div className="rounded-xl bg-[var(--bg-elev-2)] px-2 py-3">
                <ResponsiveContainer width="100%" height={88}>
                  <AreaChart
                    data={station.priceHistory.map((cents, i) => ({ hour: `${i}h`, price: cents / 100 }))}
                    margin={{ top: 4, right: 4, left: -28, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id={`detail-${station.id}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%"  stopColor={BRAND_COLORS[station.brand]} stopOpacity={0.4} />
                        <stop offset="100%" stopColor={BRAND_COLORS[station.brand]} stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="oklch(1 0 0 / 0.04)" vertical={false} />
                    <XAxis dataKey="hour" tick={{ fontSize: 9, fill: 'oklch(0.55 0.024 250)' }} axisLine={false} tickLine={false} interval={4} />
                    <YAxis tick={{ fontSize: 9, fill: 'oklch(0.55 0.024 250)' }} axisLine={false} tickLine={false} domain={['dataMin - 0.005', 'dataMax + 0.005']} tickFormatter={v => v.toFixed(2)} />
                    <Tooltip
                      contentStyle={{ background: 'var(--bg-elev-3)', border: '1px solid var(--border-default)', borderRadius: 10, fontSize: 11 }}
                      formatter={(v) => typeof v === 'number' ? `${v.toFixed(3)} €/L` : ''}
                    />
                    <Area type="monotone" dataKey="price" stroke={BRAND_COLORS[station.brand]} strokeWidth={2} fill={`url(#detail-${station.id})`} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Opening hours + amenities */}
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text-tertiary)] mb-1.5">
                  <Clock className="inline h-3 w-3 mr-1" />
                  Öffnungszeiten
                </p>
                <p className="text-xs text-[var(--text-secondary)]">{station.openingHours}</p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text-tertiary)] mb-1.5">
                  Zahlungsmethoden
                </p>
                <div className="flex gap-1">
                  {station.payments.map(p => {
                    const Icon = PAYMENT_ICONS[p]
                    return (
                      <div key={p} title={p} className="flex h-6 w-6 items-center justify-center rounded-md bg-[var(--bg-elev-3)] text-[var(--text-secondary)]">
                        <Icon className="h-3 w-3" />
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>

            {/* Amenities */}
            <div className="mt-4">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text-tertiary)] mb-1.5">Ausstattung</p>
              <div className="flex flex-wrap gap-1">
                {station.amenities.map(a => (
                  <span key={a} className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elev-2)] px-2 py-0.5 text-[10px] text-[var(--text-secondary)]">
                    {a}
                  </span>
                ))}
              </div>
            </div>

            {/* CTA buttons */}
            <div className="mt-5 flex items-center gap-2">
              <Button
                variant="primary"
                size="md"
                fullWidth
                icon={<Navigation />}
                onClick={() => toast.success(t('toast.routeStarted'), t('toast.routeStartedBody', { station: station.name }))}
              >
                Route starten
              </Button>
              <button
                onClick={() => { onToggleFavorite(station.id); toast.success(station.isFavorite ? 'Aus Favoriten entfernt' : 'Favorisiert', station.name) }}
                className={`flex h-9 w-9 items-center justify-center rounded-xl border transition-all ${
                  station.isFavorite
                    ? 'border-[oklch(0.68_0.27_340/0.3)] bg-[oklch(0.68_0.27_340/0.1)] text-[oklch(0.68_0.27_340)]'
                    : 'border-[var(--border-default)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
                aria-label="Favorit"
              >
                <Heart className={`h-4 w-4 ${station.isFavorite ? 'fill-current' : ''}`} />
              </button>
              <button
                onClick={() => toast.info(t('toast.priceAlertSet'), t('toast.priceAlertSetBody', { station: station.name }))}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-default)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-all"
                aria-label="Preisalarm"
              >
                <Bell className="h-4 w-4" />
              </button>
              <button
                onClick={() => { navigator.clipboard?.writeText(`${station.name}\n${station.address}, ${station.postalCode} ${station.city}`); toast.success(t('toast.copied'), t('toast.copiedAddress')) }}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-default)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-all"
                aria-label="Teilen"
              >
                <Share2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
