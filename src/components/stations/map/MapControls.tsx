/**
 * MapControlsOverlay — custom zoom + recenter buttons positioned over the map.
 * ZoomButton and RecenterButton are private helpers used only here.
 */
import L from 'leaflet'

/* ─── Custom map controls (zoom, recenter) ────────────────────────────────── */
export function MapControlsOverlay() {
  return (
    <div className="absolute right-3 top-3 z-[400] flex flex-col gap-1.5">
      <ZoomButton dir="in"  ariaLabel="Hineinzoomen">+</ZoomButton>
      <ZoomButton dir="out" ariaLabel="Herauszoomen">−</ZoomButton>
      <RecenterButton />
    </div>
  )
}

function ZoomButton({ dir, ariaLabel, children }: { dir: 'in' | 'out'; ariaLabel: string; children: React.ReactNode }) {
  // We use a custom div outside the map context so we need to grab map differently
  return (
    <button
      onClick={() => {
        const mapEl = document.querySelector('.leaflet-container') as HTMLElement & { _leaflet_map?: L.Map }
        const map: L.Map | undefined = mapEl?._leaflet_map ?? (window as { __tpMap?: L.Map }).__tpMap
        if (!map) return
        if (dir === 'in') map.zoomIn()
        else map.zoomOut()
      }}
      aria-label={ariaLabel}
      className="flex h-9 w-9 items-center justify-center rounded-lg glass-strong text-base font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--border-subtle)] transition-all"
    >
      {children}
    </button>
  )
}

function RecenterButton() {
  return (
    <button
      onClick={() => {
        // Dispatch a custom event the page can listen to for recenter
        window.dispatchEvent(new CustomEvent('tp:map-recenter'))
      }}
      aria-label="Auf meinen Standort zentrieren"
      className="flex h-9 w-9 items-center justify-center rounded-lg glass-strong text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--border-subtle)] transition-all"
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="3" />
        <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
      </svg>
    </button>
  )
}
