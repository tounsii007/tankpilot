import { useMemo } from 'react'
import { MapContainer, TileLayer, Marker, Popup, Circle, Polyline } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import type { Station, FuelType } from './types'
import { BRAND_COLORS, buildStationIcon, buildUserIcon } from './map/icons'
import { MapController } from './map/MapController'
import { MapControlsOverlay } from './map/MapControls'

interface InteractiveMapProps {
  stations: Station[]
  selected: Station | null
  fuelType: FuelType
  userLocation: [number, number]
  radius: number
  onSelect: (s: Station) => void
  isDark?: boolean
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
