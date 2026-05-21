import { useCallback, useEffect, useRef, useState } from 'react'
import { api, ApiError } from '../api/client'
import { useLocale } from '../i18n/LocaleContext'

/**
 * Tiny client around /api/geo (server-side Nominatim proxy).
 *
 * - `search(q)` is debounced + cancellable: rapid keystrokes don't fire a
 *   request per character, and an in-flight request is abandoned when a
 *   newer query arrives. The server-side cache makes near-duplicates cheap.
 * - `reverse(lat, lon)` is a one-shot — no debouncing needed.
 *
 * The hook reads the active locale and forwards it as `lang=` so results
 * (especially country names) come back in the user's language.
 */

export interface GeoResult {
  label:      string
  lat:        number
  lon:        number
  address: {
    street:      string | null
    houseNumber: string | null
    postal:      string | null
    city:        string | null
    state:       string | null
    country:     string | null
    countryCode: string | null
  }
}

interface SearchState {
  loading:  boolean
  error:    string | null
  results:  GeoResult[]
}

export function useGeocoder() {
  const { locale } = useLocale()
  const [search, setSearch] = useState<SearchState>({ loading: false, error: null, results: [] })

  const abortRef = useRef<AbortController | null>(null)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => () => {
    if (abortRef.current) abortRef.current.abort()
    if (debounceRef.current) clearTimeout(debounceRef.current)
  }, [])

  const searchDebounced = useCallback((query: string, opts: { delayMs?: number; countryCodes?: string } = {}) => {
    const q = query.trim()
    if (debounceRef.current) clearTimeout(debounceRef.current)
    if (abortRef.current) abortRef.current.abort()

    if (q.length < 3) {
      setSearch({ loading: false, error: null, results: [] })
      return
    }

    debounceRef.current = setTimeout(async () => {
      const ctrl = new AbortController()
      abortRef.current = ctrl
      setSearch(s => ({ ...s, loading: true, error: null }))
      try {
        const url = new URL('/api/geo/search', window.location.origin)
        url.searchParams.set('q', q)
        url.searchParams.set('lang', locale)
        if (opts.countryCodes) url.searchParams.set('country', opts.countryCodes)
        const data = await api<{ results: GeoResult[] }>(url.pathname + url.search, { signal: ctrl.signal })
        if (!ctrl.signal.aborted) {
          setSearch({ loading: false, error: null, results: data.results })
        }
      } catch (err) {
        if ((err as { name?: string }).name === 'AbortError') return
        if (!ctrl.signal.aborted) {
          setSearch({ loading: false, error: err instanceof ApiError ? err.message : 'Suche fehlgeschlagen', results: [] })
        }
      }
    }, opts.delayMs ?? 300)
  }, [locale])

  const clear = useCallback(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    if (abortRef.current) abortRef.current.abort()
    setSearch({ loading: false, error: null, results: [] })
  }, [])

  const reverse = useCallback(async (lat: number, lon: number): Promise<GeoResult | null> => {
    const url = new URL('/api/geo/reverse', window.location.origin)
    url.searchParams.set('lat', String(lat))
    url.searchParams.set('lon', String(lon))
    url.searchParams.set('lang', locale)
    try {
      const data = await api<{ result: GeoResult | null }>(url.pathname + url.search)
      return data.result
    } catch {
      return null
    }
  }, [locale])

  return { search, searchDebounced, clear, reverse }
}
