/**
 * Nominatim (OpenStreetMap) geocoding client.
 *
 * Why server-side proxy?
 *   1. Nominatim's usage policy mandates a meaningful User-Agent header; the
 *      browser sets its own UA, so the request must come from the server.
 *   2. Browsers would also leak our base origin via Referer to nominatim.openstreetmap.org.
 *   3. Server-side caching + rate-limiting keeps us compliant with the
 *      "no heavy use" + "1 request/sec" guidance (https://operations.osmfoundation.org/policies/nominatim/).
 *
 * Returns a small, stable shape regardless of Nominatim's raw response —
 * the client doesn't need to know about ::osm_id::, ::licence::, etc.
 */

const USER_AGENT = 'TankPilot/1.0 (https://tankpilot.app)'
const BASE_URL   = 'https://nominatim.openstreetmap.org'

/** Public result shape — matches what the client AddressAutocomplete expects. */
export interface GeoResult {
  /** Stable display label (e.g. "Marienplatz 1, 80331 München, Deutschland"). */
  label:      string
  lat:        number
  lon:        number
  /** Structured address — may be partial; missing pieces are null. */
  address: {
    street:     string | null
    houseNumber:string | null
    postal:     string | null
    city:       string | null
    state:      string | null
    country:    string | null
    countryCode:string | null  // ISO-3166-1 alpha-2, lowercase
  }
}

interface NominatimRaw {
  lat:           string
  lon:           string
  display_name?: string
  address?: {
    road?:           string
    house_number?:   string
    postcode?:       string
    city?:           string
    town?:           string
    village?:        string
    hamlet?:         string
    suburb?:         string
    state?:          string
    country?:        string
    country_code?:   string
  }
}

/* ─── Cache (LRU-ish) ─────────────────────────────────────────────────────── */

interface CacheEntry { value: GeoResult[]; expiresAt: number }
const CACHE_TTL_MS = 24 * 60 * 60 * 1000  // 24h — addresses don't change often
const CACHE_MAX    = 500
const cache = new Map<string, CacheEntry>()

function cacheGet(key: string): GeoResult[] | undefined {
  const e = cache.get(key)
  if (!e) return undefined
  if (e.expiresAt < Date.now()) { cache.delete(key); return undefined }
  // Move to most-recent
  cache.delete(key); cache.set(key, e)
  return e.value
}

function cacheSet(key: string, value: GeoResult[]): void {
  if (cache.size >= CACHE_MAX) {
    // Drop oldest (Map iteration is insertion-ordered)
    const oldest = cache.keys().next().value
    if (oldest) cache.delete(oldest)
  }
  cache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS })
}

/* ─── Helpers ────────────────────────────────────────────────────────────── */

function mapRaw(raw: NominatimRaw): GeoResult {
  const a = raw.address ?? {}
  const city = a.city ?? a.town ?? a.village ?? a.hamlet ?? a.suburb ?? null
  return {
    label: raw.display_name ?? '',
    lat:   Number(raw.lat),
    lon:   Number(raw.lon),
    address: {
      street:      a.road ?? null,
      houseNumber: a.house_number ?? null,
      postal:      a.postcode ?? null,
      city,
      state:       a.state ?? null,
      country:     a.country ?? null,
      countryCode: a.country_code ?? null,
    },
  }
}

async function fetchJson(url: string): Promise<unknown> {
  const res = await fetch(url, {
    headers: {
      'User-Agent':      USER_AGENT,
      'Accept':          'application/json',
      'Accept-Language': 'de,en;q=0.7,fr;q=0.5',
    },
  })
  if (!res.ok) throw new Error(`Nominatim ${res.status}: ${res.statusText}`)
  return res.json()
}

/* ─── Public API ─────────────────────────────────────────────────────────── */

export interface SearchOptions {
  /** ISO 3166-1 alpha-2 country code(s) to bias results, comma-separated. */
  countryCodes?: string
  /** Maximum number of results (Nominatim's own cap is 50; we keep it modest). */
  limit?: number
  /** Preferred language for results (BCP-47, e.g. "de", "en"). */
  language?: string
}

export async function searchAddress(query: string, opts: SearchOptions = {}): Promise<GeoResult[]> {
  const q = query.trim()
  if (q.length < 3) return []

  const limit = Math.min(opts.limit ?? 5, 10)
  const countryCodes = opts.countryCodes ?? 'de,at,ch,fr'
  const lang = opts.language ?? 'de'

  const cacheKey = `search:${lang}:${countryCodes}:${limit}:${q.toLowerCase()}`
  const hit = cacheGet(cacheKey)
  if (hit) return hit

  const url = new URL('/search', BASE_URL)
  url.searchParams.set('q', q)
  url.searchParams.set('format', 'jsonv2')
  url.searchParams.set('addressdetails', '1')
  url.searchParams.set('limit', String(limit))
  url.searchParams.set('countrycodes', countryCodes)
  url.searchParams.set('accept-language', lang)

  const raw = await fetchJson(url.toString()) as NominatimRaw[]
  const mapped = raw.map(mapRaw)
  cacheSet(cacheKey, mapped)
  return mapped
}

export interface ReverseOptions {
  /** Preferred language for the response (BCP-47). */
  language?: string
  /** Zoom level 0–18 — higher = more precise (default 18 = "building"). */
  zoom?: number
}

export async function reverseGeocode(lat: number, lon: number, opts: ReverseOptions = {}): Promise<GeoResult | null> {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return null

  const lang = opts.language ?? 'de'
  const zoom = Math.min(Math.max(opts.zoom ?? 18, 0), 18)

  // Round to ~10m precision for caching — finer keys would defeat the cache.
  const rLat = Math.round(lat * 1e4) / 1e4
  const rLon = Math.round(lon * 1e4) / 1e4
  const cacheKey = `rev:${lang}:${zoom}:${rLat},${rLon}`
  const hit = cacheGet(cacheKey)
  if (hit) return hit[0] ?? null

  const url = new URL('/reverse', BASE_URL)
  url.searchParams.set('lat', String(lat))
  url.searchParams.set('lon', String(lon))
  url.searchParams.set('format', 'jsonv2')
  url.searchParams.set('addressdetails', '1')
  url.searchParams.set('zoom', String(zoom))
  url.searchParams.set('accept-language', lang)

  const raw = await fetchJson(url.toString()) as NominatimRaw
  if (!raw || !raw.lat) return null
  const mapped = mapRaw(raw)
  cacheSet(cacheKey, [mapped])
  return mapped
}

/** Test-only escape hatch — clears the LRU cache between unit tests. */
export function _clearCacheForTests(): void {
  cache.clear()
}

/** Test-only escape hatch — directly seed a cached entry. */
export function _seedCacheForTests(key: string, value: GeoResult[]): void {
  cache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS })
}
