import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { MapPin, Loader2, Crosshair, X } from 'lucide-react'
import { Input } from './Input'
import { useGeocoder, type GeoResult } from '../../hooks/useGeocoder'
import { useGeolocation } from '../../hooks/useGeolocation'
import { useT, type TFn } from '../../i18n/LocaleContext'
import { useToast } from './Toast'

/**
 * Address input with two precision boosters wired in:
 *
 *  1. **Autocomplete** — typing 3+ chars debounces a query to
 *     `/api/geo/search` (OSM Nominatim, server-proxied + cached). The
 *     dropdown lists Nominatim's best matches; picking one fires
 *     `onResolve(GeoResult)` with the structured address + lat/lon.
 *
 *  2. **Use my location** button — calls `navigator.geolocation` with
 *     `enableHighAccuracy: true` then reverse-geocodes the GPS fix
 *     back into a structured address. Same `onResolve` callback fires.
 *
 * The component is intentionally controlled: the parent owns the visible
 * input string. We only handle the dropdown + the GPS button.
 */

export interface AddressAutocompleteProps {
  label?:        string
  placeholder?:  string
  value:         string
  onChange:      (next: string) => void
  /** Fires when the user picks a suggestion or accepts the GPS reverse lookup. */
  onResolve:     (result: GeoResult) => void
  /** Comma-separated ISO codes (e.g. "de,at,ch") to bias suggestions. */
  countryCodes?: string
  error?:        string
  /** Hide the "use my location" Crosshair button. */
  hideGpsButton?:boolean
  autoComplete?: string
  className?:    string
}

export function AddressAutocomplete({
  label, placeholder, value, onChange, onResolve, countryCodes,
  error, hideGpsButton, autoComplete = 'street-address', className,
}: AddressAutocompleteProps) {
  const t = useT()
  const toast = useToast()
  const { search, searchDebounced, clear, reverse } = useGeocoder()
  const geo = useGeolocation()

  const [open, setOpen] = useState(false)
  const [highlight, setHighlight] = useState(0)
  const [dropdownRect, setDropdownRect] = useState<{ top: number; left: number; width: number } | null>(null)

  const wrapperRef = useRef<HTMLDivElement>(null)
  const inputRef   = useRef<HTMLInputElement>(null)

  // ── Position the portal dropdown under the input ────────────────────────
  const recalcRect = () => {
    const el = inputRef.current
    if (!el) return
    const r = el.getBoundingClientRect()
    setDropdownRect({ top: r.bottom + 4, left: r.left, width: r.width })
  }
  useEffect(() => {
    if (!open) return
    recalcRect()
    const onScroll = () => recalcRect()
    window.addEventListener('scroll', onScroll, true)
    window.addEventListener('resize', recalcRect)
    return () => {
      window.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('resize', recalcRect)
    }
  }, [open])

  // ── Close on outside click ──────────────────────────────────────────────
  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      const w = wrapperRef.current
      const target = e.target as Node
      if (w && !w.contains(target) && !(target as HTMLElement).closest('[data-address-suggestions]')) {
        setOpen(false)
      }
    }
    window.addEventListener('mousedown', onDown)
    return () => window.removeEventListener('mousedown', onDown)
  }, [open])

  // ── Reset highlight when results change ─────────────────────────────────
  useEffect(() => { setHighlight(0) }, [search.results.length])

  // ── GPS button → reverse-geocode → onResolve ────────────────────────────
  useEffect(() => {
    if (geo.status !== 'ok' || !geo.position) return
    let cancelled = false
    ;(async () => {
      const res = await reverse(geo.position!.lat, geo.position!.lon)
      if (cancelled) return
      if (!res) {
        toast.error(t('toast.geoFailed'))
        return
      }
      onResolve(res)
      toast.success(t('toast.geoUsed'), formatAccuracy(geo.position!.accuracyM, t))
    })()
    return () => { cancelled = true }
    // We intentionally don't include onResolve/toast/t/reverse in the deps;
    // re-running for those would re-trigger the reverse on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [geo.status, geo.position?.lat, geo.position?.lon])

  // ── GPS error toast ─────────────────────────────────────────────────────
  useEffect(() => {
    if (geo.status === 'error' && geo.error) {
      const key: 'toast.geoDenied' | 'toast.geoUnavailable' | 'toast.geoTimeout' | 'toast.geoUnsupported' =
        geo.error.code === 'denied' ? 'toast.geoDenied'
        : geo.error.code === 'timeout' ? 'toast.geoTimeout'
        : geo.error.code === 'unsupported' ? 'toast.geoUnsupported'
        : 'toast.geoUnavailable'
      toast.error(t(key))
      geo.reset()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [geo.status])

  // ── Handlers ────────────────────────────────────────────────────────────
  const handleChange = (next: string) => {
    onChange(next)
    searchDebounced(next, { countryCodes })
    setOpen(true)
  }

  const handlePick = (r: GeoResult) => {
    onResolve(r)
    clear()
    setOpen(false)
    inputRef.current?.blur()
  }

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open || search.results.length === 0) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setHighlight(h => Math.min(h + 1, search.results.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setHighlight(h => Math.max(h - 1, 0))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      const pick = search.results[highlight]
      if (pick) handlePick(pick)
    } else if (e.key === 'Escape') {
      setOpen(false)
    }
  }

  const requestGps = () => {
    geo.request()
    toast.info(t('toast.geoRequesting'))
  }

  return (
    <div ref={wrapperRef} className={className}>
      <Input
        ref={inputRef}
        label={label}
        placeholder={placeholder}
        leftIcon={<MapPin />}
        rightIcon={
          !hideGpsButton ? (
            <button
              type="button"
              onClick={requestGps}
              aria-label={t('addr.useMyLocation')}
              title={t('addr.useMyLocation')}
              className="cursor-pointer hover:text-[var(--text-primary)] transition-colors disabled:opacity-50"
              disabled={geo.status === 'requesting'}
            >
              {geo.status === 'requesting'
                ? <Loader2 className="h-4 w-4 animate-spin" />
                : <Crosshair className="h-4 w-4" />}
            </button>
          ) : undefined
        }
        value={value}
        onChange={(e) => handleChange(e.target.value)}
        onFocus={() => { if (search.results.length > 0) setOpen(true); recalcRect() }}
        onKeyDown={onKeyDown}
        error={error}
        autoComplete={autoComplete}
      />

      {open && dropdownRect && typeof document !== 'undefined' && createPortal(
        <AnimatePresence>
          {(search.loading || search.results.length > 0 || search.error) && (
            <motion.div
              data-address-suggestions
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.15 }}
              role="listbox"
              style={{ position: 'fixed', top: dropdownRect.top, left: dropdownRect.left, width: dropdownRect.width, zIndex: 60 }}
              className="overflow-hidden rounded-2xl border border-[var(--border-default)] glass-strong shadow-[0_18px_44px_-12px_oklch(0_0_0/0.45)]"
            >
              {search.loading && (
                <div className="flex items-center gap-2 px-4 py-3 text-sm text-[var(--text-tertiary)]">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {t('addr.searching')}
                </div>
              )}
              {!search.loading && search.error && (
                <div className="px-4 py-3 text-sm text-[oklch(0.65_0.24_25)]">{search.error}</div>
              )}
              {!search.loading && !search.error && search.results.map((r, i) => (
                <button
                  key={`${r.lat},${r.lon},${i}`}
                  type="button"
                  role="option"
                  aria-selected={i === highlight}
                  onMouseEnter={() => setHighlight(i)}
                  onClick={() => handlePick(r)}
                  className={`flex w-full items-start gap-2 px-4 py-2.5 text-left text-sm transition-colors ${
                    i === highlight
                      ? 'bg-[oklch(0.65_0.24_252/0.18)] text-[var(--text-primary)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--border-subtle)]'
                  }`}
                >
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--text-tertiary)]" />
                  <span className="leading-snug">{r.label}</span>
                </button>
              ))}
              {!search.loading && !search.error && search.results.length === 0 && value.trim().length >= 3 && (
                <div className="flex items-center gap-2 px-4 py-3 text-sm text-[var(--text-tertiary)]">
                  <X className="h-3.5 w-3.5" />
                  {t('addr.noMatches')}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </div>
  )
}

function formatAccuracy(m: number, t: TFn): string {
  // Round to nearest metre for sub-100m, kilometres beyond that
  const rounded = m < 100 ? Math.round(m) : Math.round(m / 100) / 10
  const unit = m < 100 ? 'm' : 'km'
  return t('addr.gpsAccuracy', { value: `${rounded} ${unit}` })
}
