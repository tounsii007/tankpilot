import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { searchAddress, reverseGeocode, _clearCacheForTests, _seedCacheForTests } from './nominatim'

/**
 * We unit-test the Nominatim client by intercepting `globalThis.fetch`. That
 * lets us assert on:
 *   - request URL shape (params we pass to Nominatim)
 *   - cache hits skip the network entirely
 *   - the response mapper handles real-world Nominatim payloads
 *
 * No real network calls: the harness ships `fetch` as a global since Node 18,
 * so vi.spyOn(globalThis, 'fetch') is the right hook.
 */

const SAMPLE_RAW = {
  lat: '48.1374',
  lon: '11.5755',
  display_name: 'Marienplatz, 80331 München, Deutschland',
  address: {
    road: 'Marienplatz',
    house_number: '1',
    postcode: '80331',
    city: 'München',
    state: 'Bayern',
    country: 'Deutschland',
    country_code: 'de',
  },
}

function mockFetch(json: unknown, init: { ok?: boolean; status?: number } = {}) {
  return vi.fn(async () => ({
    ok: init.ok ?? true,
    status: init.status ?? 200,
    statusText: init.ok === false ? 'Internal Server Error' : 'OK',
    json: async () => json,
  } as unknown as Response))
}

beforeEach(() => { _clearCacheForTests() })
afterEach(() => { vi.restoreAllMocks() })

describe('searchAddress', () => {
  it('returns [] for queries shorter than 3 chars without hitting the network', async () => {
    const f = mockFetch([])
    vi.stubGlobal('fetch', f)
    expect(await searchAddress('ab')).toEqual([])
    expect(await searchAddress('  ')).toEqual([])
    expect(f).not.toHaveBeenCalled()
  })

  it('forwards the query + country bias + language to Nominatim and maps the response', async () => {
    const f = mockFetch([SAMPLE_RAW])
    vi.stubGlobal('fetch', f)

    const out = await searchAddress('Marienplatz München', { countryCodes: 'de', language: 'de', limit: 3 })

    expect(out).toHaveLength(1)
    expect(out[0]).toMatchObject({
      lat: 48.1374,
      lon: 11.5755,
      label: 'Marienplatz, 80331 München, Deutschland',
      address: {
        street: 'Marienplatz',
        houseNumber: '1',
        postal: '80331',
        city: 'München',
        country: 'Deutschland',
        countryCode: 'de',
      },
    })

    // Request URL contains all expected params
    expect(f).toHaveBeenCalledOnce()
    const url = String((f.mock.calls[0] as unknown as [string])[0])
    expect(url).toContain('q=Marienplatz+M%C3%BCnchen')
    expect(url).toContain('format=jsonv2')
    expect(url).toContain('addressdetails=1')
    expect(url).toContain('countrycodes=de')
    expect(url).toContain('accept-language=de')
    expect(url).toContain('limit=3')
  })

  it('falls back to town/village/hamlet when "city" is missing', async () => {
    const f = mockFetch([{ lat: '50.0', lon: '8.0', address: { town: 'Kleinkleckersdorf' } }])
    vi.stubGlobal('fetch', f)
    const out = await searchAddress('Klein')
    expect(out[0]!.address.city).toBe('Kleinkleckersdorf')
  })

  it('caches results — second identical call does not hit the network', async () => {
    const f = mockFetch([SAMPLE_RAW])
    vi.stubGlobal('fetch', f)
    await searchAddress('Marienplatz')
    await searchAddress('Marienplatz')
    expect(f).toHaveBeenCalledOnce()
  })

  it('cache key is normalised — case differences hit the same entry', async () => {
    const f = mockFetch([SAMPLE_RAW])
    vi.stubGlobal('fetch', f)
    await searchAddress('Marienplatz')
    await searchAddress('MARIENPLATZ')
    expect(f).toHaveBeenCalledOnce()
  })

  it('caps limit at 10', async () => {
    const f = mockFetch([])
    vi.stubGlobal('fetch', f)
    await searchAddress('Berlin', { limit: 999 })
    const url = String((f.mock.calls[0] as unknown as [string])[0])
    expect(url).toContain('limit=10')
  })

  it('propagates errors from Nominatim as thrown exceptions', async () => {
    const f = mockFetch(null, { ok: false, status: 503 })
    vi.stubGlobal('fetch', f)
    await expect(searchAddress('Berlin')).rejects.toThrow(/503/)
  })
})

describe('reverseGeocode', () => {
  it('returns null for invalid coords without hitting the network', async () => {
    const f = mockFetch({})
    vi.stubGlobal('fetch', f)
    expect(await reverseGeocode(NaN, 0)).toBeNull()
    expect(await reverseGeocode(0, NaN)).toBeNull()
    expect(await reverseGeocode(91, 0)).toBeNull()
    expect(await reverseGeocode(0, 181)).toBeNull()
    expect(f).not.toHaveBeenCalled()
  })

  it('maps Nominatim reverse-geocode response into our shape', async () => {
    const f = mockFetch(SAMPLE_RAW)
    vi.stubGlobal('fetch', f)
    const out = await reverseGeocode(48.1374, 11.5755, { language: 'en', zoom: 18 })
    expect(out).not.toBeNull()
    expect(out!.address.postal).toBe('80331')
    expect(out!.address.city).toBe('München')
    expect(out!.address.countryCode).toBe('de')

    const url = String((f.mock.calls[0] as unknown as [string])[0])
    expect(url).toContain('lat=48.1374')
    expect(url).toContain('lon=11.5755')
    expect(url).toContain('zoom=18')
    expect(url).toContain('accept-language=en')
  })

  it('clamps zoom into the 0–18 range', async () => {
    const f = mockFetch(SAMPLE_RAW)
    vi.stubGlobal('fetch', f)
    await reverseGeocode(48, 11, { zoom: 999 })
    const url = String((f.mock.calls[0] as unknown as [string])[0])
    expect(url).toContain('zoom=18')
  })

  it('caches results by ~10m precision', async () => {
    const f = mockFetch(SAMPLE_RAW)
    vi.stubGlobal('fetch', f)
    await reverseGeocode(48.13745, 11.57555)
    await reverseGeocode(48.13746, 11.57556)  // within rounding precision
    expect(f).toHaveBeenCalledOnce()
  })

  it('returns null if Nominatim returns an empty body', async () => {
    vi.stubGlobal('fetch', mockFetch({}))
    expect(await reverseGeocode(48, 11)).toBeNull()
  })

  it('seedCacheForTests serves pre-canned results without hitting fetch', async () => {
    const f = mockFetch([])
    vi.stubGlobal('fetch', f)
    _seedCacheForTests('search:de:de,at,ch,fr:5:berlin', [{
      label: 'Berlin', lat: 52.52, lon: 13.4,
      address: { street: null, houseNumber: null, postal: null, city: 'Berlin', state: null, country: 'Deutschland', countryCode: 'de' },
    }])
    const out = await searchAddress('Berlin')
    expect(out[0]!.label).toBe('Berlin')
    expect(f).not.toHaveBeenCalled()
  })
})
