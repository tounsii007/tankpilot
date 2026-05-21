import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Wraps `navigator.geolocation.getCurrentPosition` with React-friendly state.
 *
 * Defaults to `enableHighAccuracy: true` to satisfy "der Standort sollte sehr
 * präzise sein" — uses GPS when available instead of coarse IP geolocation.
 * The trade-off is slower acquisition (multiple seconds) and higher battery
 * cost; for an explicit user gesture ("use my location" button) that's fine.
 *
 * Errors are normalised so the UI doesn't have to handle the four possible
 * `PositionError.code` values:
 *   - 'denied'        — user said no, or settings block it
 *   - 'unavailable'   — sensors couldn't get a fix in time
 *   - 'timeout'       — exceeded the timeout option
 *   - 'unsupported'   — navigator.geolocation not present (very old browser)
 */

export type GeoErrorCode = 'denied' | 'unavailable' | 'timeout' | 'unsupported'

export interface GeoPosition {
  lat:        number
  lon:        number
  /** GPS accuracy in metres (radius of 68% confidence). */
  accuracyM:  number
  timestamp:  number
}

export interface GeoError {
  code:    GeoErrorCode
  message: string
}

interface State {
  status:   'idle' | 'requesting' | 'ok' | 'error'
  position: GeoPosition | null
  error:    GeoError | null
}

const INITIAL: State = { status: 'idle', position: null, error: null }

export interface UseGeolocationOptions {
  /** Default: true — request best available accuracy (GPS over Wi-Fi). */
  enableHighAccuracy?: boolean
  /** Default: 15 000 ms. */
  timeoutMs?:          number
  /** Default: 0 — accept fresh fixes only. Set higher to allow cached. */
  maximumAgeMs?:       number
}

function mapPositionError(e: GeolocationPositionError): GeoError {
  switch (e.code) {
    case 1: return { code: 'denied',      message: e.message || 'Standortzugriff abgelehnt' }
    case 2: return { code: 'unavailable', message: e.message || 'Position nicht verfügbar' }
    case 3: return { code: 'timeout',     message: e.message || 'Zeitüberschreitung' }
    default: return { code: 'unavailable', message: e.message || 'Unbekannter Fehler' }
  }
}

export function useGeolocation(opts: UseGeolocationOptions = {}) {
  const [state, setState] = useState<State>(INITIAL)
  const cancelled = useRef(false)

  useEffect(() => () => { cancelled.current = true }, [])

  const request = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setState({
        status: 'error',
        position: null,
        error: { code: 'unsupported', message: 'navigator.geolocation nicht verfügbar' },
      })
      return
    }
    setState({ status: 'requesting', position: null, error: null })
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (cancelled.current) return
        setState({
          status: 'ok',
          position: {
            lat: pos.coords.latitude,
            lon: pos.coords.longitude,
            accuracyM: pos.coords.accuracy,
            timestamp: pos.timestamp,
          },
          error: null,
        })
      },
      (err) => {
        if (cancelled.current) return
        setState({ status: 'error', position: null, error: mapPositionError(err) })
      },
      {
        enableHighAccuracy: opts.enableHighAccuracy ?? true,
        timeout:            opts.timeoutMs ?? 15_000,
        maximumAge:         opts.maximumAgeMs ?? 0,
      },
    )
  }, [opts.enableHighAccuracy, opts.timeoutMs, opts.maximumAgeMs])

  const reset = useCallback(() => setState(INITIAL), [])

  return { ...state, request, reset }
}
