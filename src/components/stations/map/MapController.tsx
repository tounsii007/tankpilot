/**
 * MapController — imperative pan/zoom side-effect component.
 * Uses react-leaflet's useMap to flyTo selected station or back to user location.
 */
import { useEffect } from 'react'
import { useMap } from 'react-leaflet'
import type { Station } from '../types'

/* Component to pan & zoom to selected station */
export function MapController({ selected, userLocation }: { selected: Station | null; userLocation: [number, number] }) {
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
