/**
 * Custom Leaflet divIcons — station marker pill + user-location pulse.
 */
import L from 'leaflet'
import type { Station, FuelType } from '../types'

export const BRAND_COLORS: Record<string, string> = {
  ARAL: '#004F9E', Shell: '#FBCE07', BP: '#009B3A',
  Esso: '#CC0033', Jet: '#E30614', Total: '#D0021B', Avia: '#E85B11',
}

/* Build a beautiful custom HTML divIcon for each station */
export function buildStationIcon(s: Station, fuelType: FuelType, isSelected: boolean, isCheapest: boolean) {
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
export function buildUserIcon() {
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
