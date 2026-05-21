import { useEffect, useRef, useMemo } from 'react'
import { MapContainer, TileLayer, Marker, Popup, Circle, Polyline, useMap } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import type { Station, FuelType } from './types'

interface InteractiveMapProps {
  stations: Station[]
  selected: Station | null
  fuelType: FuelType
  userLocation: [number, number]
  radius: number
  onSelect: (s: Station) => void
  isDark?: boolean
}

const BRAND_COLORS: Record<string, string> = {
  ARAL: '#004F9E', Shell: '#FBCE07', BP: '#009B3A',
  Esso: '#CC0033', Jet: '#E30614', Total: '#D0021B', Avia: '#E85B11',
}

/* Build a beautiful custom HTML divIcon for each station */
function buildStationIcon(s: Station, fuelType: FuelType, isSelected: boolean, isCheapest: boolean) {
  const price = s.prices[fuelType]
  const color = BRAND_COLORS[s.brand] ?? '#6366f1'
  const scale = isSelected ? 1.15 : 1
  const ring = isCheapest
    ? `box-shadow: 0 0 0 3px oklch(0.74 0.18 155 / 0.6), 0 4px 16px oklch(0 0 0 / 0.4);`
    : isSelected
      ? `box-shadow: 0 0 0 3px oklch(0.65 0.24 252 / 0.55), 0 4px 16px oklch(0 0 0 / 0.4);`
      : `box-shadow: 0 2px 10px oklch(0 0 0 / 0.35);`

  const html = `
    <div style="
      position: relative;
      transform: translate(-50%, -100%) scale(${scale});
      transform-origin: bottom center;
      transition: transform 0.18s cubic-bezier(0.16, 1, 0.3, 1);
    ">
      <div style="
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 0;
      ">
        <!-- Price bubble -->
        <div style="
          display: inline-flex;
          align-items: center;
          gap: 4px;
          padding: 3px 8px 3px 6px;
          background: ${color};
          color: ${s.brand === 'Shell' ? '#1f2937' : '#fff'};
          border-radius: 999px;
          font: 700 11px/1 'Inter', system-ui, sans-serif;
          font-feature-settings: 'tnum';
          white-space: nowrap;
          border: 2px solid #fff;
          ${ring}
        ">
          <svg width="10" height="10" viewBox="0 0 24 24" fill="${s.brand === 'Shell' ? '#1f2937' : '#fff'}" style="opacity:.9">
            <path d="M14 2H6a2 2 0 0 0-2 2v18h12V4a2 2 0 0 0-2-2zm-6 2h4v3H8V4zm12 6.5l-2 .5v8h-2v-9.5l4-2v8c0 .5-.5 1-1 1s-1-.5-1-1V11l2 .5z"/>
          </svg>
          ${price.toFixed(3)}
        </div>
        <!-- Stem -->
        <div style="
          width: 2px;
          height: 8px;
          background: ${color};
          opacity: 0.7;
          margin-top: -1px;
        "></div>
        <!-- Anchor dot -->
        <div style="
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: ${color};
          border: 2px solid #fff;
          margin-top: -3px;
        "></div>
      </div>
    </div>
  `

  return L.divIcon({
    className: 'tp-station-marker',
    html,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  })
}

/* User location pulse icon */
function buildUserIcon() {
  const html = `
    <div style="position: relative; transform: translate(-50%, -50%);">
      <div style="
        position: absolute;
        inset: -10px;
        border-radius: 50%;
        background: oklch(0.65 0.24 252 / 0.18);
        animation: tp-pulse 2.4s ease-out infinite;
      "></div>
      <div style="
        width: 16px;
        height: 16px;
        border-radius: 50%;
        background: oklch(0.65 0.24 252);
        border: 3px solid #fff;
        box-shadow: 0 0 16px oklch(0.65 0.24 252 / 0.7), 0 2px 8px oklch(0 0 0 / 0.4);
      "></div>
    </div>
  `
  return L.divIcon({
    className: 'tp-user-marker',
    html,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  })
}

/* Component to pan & zoom to selected station */
function MapController({ selected, userLocation }: { selected: Station | null; userLocation: [number, number] }) {
  const map = useMap()
  useEffect(() => {
    if (selected) {
      map.flyTo([selected.lat, selected.lng], 15, { duration: 0.8 })
    } else {
      map.flyTo(userLocation, 13, { duration: 0.8 })
    }
  }, [selected, userLocation, map])
  return null
}

/* ─── Main component ─────────────────────────────────────────────────────── */
export default function InteractiveMap({
  stations, selected, fuelType, userLocation, radius, onSelect, isDark = true,
}: InteractiveMapProps) {
  const cheapestId = useMemo(
    () => [...stations].sort((a, b) => a.prices[fuelType] - b.prices[fuelType])[0]?.id,
    [stations, fuelType]
  )

  const tileUrl = isDark
    ? 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png'
    : 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png'

  return (
    <div className="relative h-full w-full overflow-hidden rounded-2xl glass">
      <MapContainer
        center={userLocation}
        zoom={13}
        zoomControl={false}
        scrollWheelZoom
        className="h-full w-full"
        style={{ background: 'var(--bg-elev-2)' }}
      >
        <TileLayer
          attribution='&copy; OpenStreetMap &copy; CARTO'
          url={tileUrl}
          subdomains="abcd"
          maxZoom={19}
        />

        {/* Search radius */}
        <Circle
          center={userLocation}
          radius={radius * 1000}
          pathOptions={{
            color: 'oklch(0.65 0.24 252)',
            fillColor: 'oklch(0.65 0.24 252)',
            fillOpacity: 0.05,
            weight: 1.5,
            dashArray: '6 6',
          }}
        />

        {/* User location */}
        <Marker position={userLocation} icon={buildUserIcon()}>
          <Popup>
            <div style={{ font: '500 12px Inter, sans-serif' }}>
              <strong>Dein Standort</strong><br />
              <span style={{ color: '#888', fontSize: 11 }}>GPS aktiv</span>
            </div>
          </Popup>
        </Marker>

        {/* Route line to selected station */}
        {selected && (
          <Polyline
            positions={[userLocation, [selected.lat, selected.lng]]}
            pathOptions={{
              color: 'oklch(0.82 0.16 200)',
              weight: 3,
              opacity: 0.7,
              dashArray: '8 6',
            }}
          />
        )}

        {/* Station markers */}
        {stations.map(s => (
          <Marker
            key={s.id}
            position={[s.lat, s.lng]}
            icon={buildStationIcon(s, fuelType, selected?.id === s.id, cheapestId === s.id)}
            eventHandlers={{ click: () => onSelect(s) }}
          >
            <Popup>
              <div style={{ font: '500 12px Inter, sans-serif', minWidth: 180 }}>
                <strong style={{ fontSize: 13 }}>{s.name}</strong>
                <div style={{ color: '#888', fontSize: 11, marginTop: 2 }}>{s.address}</div>
                <div style={{
                  marginTop: 8,
                  display: 'flex',
                  alignItems: 'baseline',
                  gap: 4,
                }}>
                  <span style={{
                    fontSize: 20,
                    fontWeight: 800,
                    color: BRAND_COLORS[s.brand],
                  }}>
                    {s.prices[fuelType].toFixed(3)}
                  </span>
                  <span style={{ color: '#888', fontSize: 11 }}>€/L · {fuelType.toUpperCase()}</span>
                </div>
                <div style={{
                  marginTop: 4,
                  fontSize: 11,
                  color: '#666',
                }}>
                  {s.distance} km · ⭐ {s.rating}
                </div>
              </div>
            </Popup>
          </Marker>
        ))}

        <MapController selected={selected} userLocation={userLocation} />
      </MapContainer>

      {/* Map controls overlay */}
      <MapControlsOverlay />

      {/* Legend */}
      <div className="absolute bottom-3 left-3 z-[400] glass-strong rounded-2xl px-3 py-2">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-secondary)] mb-1.5">Legende</p>
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-[oklch(0.65_0.24_252)] ring-2 ring-[oklch(0.65_0.24_252/0.3)]" />
            <span className="text-[10px] text-[var(--text-tertiary)]">Dein Standort</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-[oklch(0.74_0.18_155)]" />
            <span className="text-[10px] text-[var(--text-tertiary)]">Günstigste</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-[oklch(0.82_0.16_200)]" />
            <span className="text-[10px] text-[var(--text-tertiary)]">Ausgewählt</span>
          </div>
        </div>
      </div>
    </div>
  )
}

/* ─── Custom map controls (zoom, recenter) ────────────────────────────────── */
function MapControlsOverlay() {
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
        // @ts-expect-error — Leaflet attaches the map instance to the DOM node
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
