import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { MapPin, Loader2, X } from 'lucide-react'
import type { GeoResult } from '../../hooks/useGeocoder'
import type { TFn } from '../../i18n/LocaleContext'

/**
 * Portal-rendered dropdown for AddressAutocomplete suggestions.
 * Owns the loading/error/empty/result rendering plus the framer-motion
 * mount animation; positioning + state machine live in the parent.
 */

export interface AddressSuggestionListProps {
  open:         boolean
  loading:      boolean
  error:        string | null
  results:      GeoResult[]
  highlight:    number
  onHighlight:  (index: number) => void
  onPick:       (result: GeoResult) => void
  emptyVisible: boolean
  rect:         { top: number; left: number; width: number } | null
  t:            TFn
}

export function AddressSuggestionList({
  open, loading, error, results, highlight, onHighlight, onPick, emptyVisible, rect, t,
}: AddressSuggestionListProps) {
  if (!open || !rect || typeof document === 'undefined') return null

  return createPortal(
    <AnimatePresence>
      {(loading || results.length > 0 || error) && (
        <motion.div
          data-address-suggestions
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.15 }}
          role="listbox"
          style={{ position: 'fixed', top: rect.top, left: rect.left, width: rect.width, zIndex: 60 }}
          className="overflow-hidden rounded-2xl border border-[var(--border-default)] glass-strong shadow-[0_18px_44px_-12px_oklch(0_0_0/0.45)]"
        >
          {loading && (
            <div className="flex items-center gap-2 px-4 py-3 text-sm text-[var(--text-tertiary)]">
              <Loader2 className="h-4 w-4 animate-spin" />
              {t('addr.searching')}
            </div>
          )}
          {!loading && error && (
            <div className="px-4 py-3 text-sm text-[oklch(0.65_0.24_25)]">{error}</div>
          )}
          {!loading && !error && results.map((r, i) => (
            <button
              key={`${r.lat},${r.lon},${i}`}
              type="button"
              role="option"
              aria-selected={i === highlight}
              onMouseEnter={() => onHighlight(i)}
              onClick={() => onPick(r)}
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
          {!loading && !error && results.length === 0 && emptyVisible && (
            <div className="flex items-center gap-2 px-4 py-3 text-sm text-[var(--text-tertiary)]">
              <X className="h-3.5 w-3.5" />
              {t('addr.noMatches')}
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
