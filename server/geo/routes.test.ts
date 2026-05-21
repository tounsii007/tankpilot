import { describe, it, expect, beforeAll, beforeEach } from 'vitest'
import { mkdtempSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

beforeAll(() => {
  const dir = mkdtempSync(join(tmpdir(), 'tp-geo-'))
  process.env.DB_PATH = join(dir, 'geo.db')
  process.env.JWT_SECRET = 'test-secret-32-chars-AAAAAAAAAAAAAAAA'
  process.env.NODE_ENV = 'test'
})

async function makeApp() {
  const { Hono } = await import('hono')
  const geoRoutes = (await import('./routes')).default
  const { _seedCacheForTests, _clearCacheForTests } = await import('./nominatim')
  await import('../db')
  _clearCacheForTests()
  // Seed both a search and a reverse result so tests don't need to mock fetch
  // (the route layer calls into the cache the same way the rest of the code does)
  _seedCacheForTests('search:de:de,at,ch,fr:5:marienplatz', [{
    label: 'Marienplatz, 80331 München, Deutschland',
    lat: 48.1374, lon: 11.5755,
    address: { street: 'Marienplatz', houseNumber: '1', postal: '80331', city: 'München', state: 'Bayern', country: 'Deutschland', countryCode: 'de' },
  }])
  _seedCacheForTests('rev:de:18:48.1374,11.5755', [{
    label: 'Marienplatz, 80331 München, Deutschland',
    lat: 48.1374, lon: 11.5755,
    address: { street: 'Marienplatz', houseNumber: '1', postal: '80331', city: 'München', state: 'Bayern', country: 'Deutschland', countryCode: 'de' },
  }])
  const app = new Hono()
  app.route('/api/geo', geoRoutes)
  return app
}

let app: import('hono').Hono
beforeEach(async () => { app = await makeApp() })

describe('GET /api/geo/search', () => {
  it('returns mapped results from the cache', async () => {
    const res = await app.request('/api/geo/search?q=Marienplatz&lang=de')
    expect(res.status).toBe(200)
    const body = await res.json() as { results: Array<{ label: string; lat: number; address: { postal: string } }> }
    expect(body.results).toHaveLength(1)
    expect(body.results[0]!.address.postal).toBe('80331')
  })

  it('rejects a query shorter than 2 chars (zod validation)', async () => {
    const res = await app.request('/api/geo/search?q=a')
    expect(res.status).toBe(400)
  })

  it('rejects a missing query', async () => {
    const res = await app.request('/api/geo/search')
    expect(res.status).toBe(400)
  })

  it('rejects an unknown language', async () => {
    const res = await app.request('/api/geo/search?q=Marienplatz&lang=zz')
    expect(res.status).toBe(400)
  })

  it('rejects a malformed country bias', async () => {
    const res = await app.request('/api/geo/search?q=Marienplatz&country=GERMANY')
    expect(res.status).toBe(400)
  })
})

describe('GET /api/geo/reverse', () => {
  it('returns the mapped reverse-geocoded result', async () => {
    const res = await app.request('/api/geo/reverse?lat=48.1374&lon=11.5755')
    expect(res.status).toBe(200)
    const body = await res.json() as { result: { address: { city: string } } }
    expect(body.result.address.city).toBe('München')
  })

  it('rejects out-of-range latitude', async () => {
    const res = await app.request('/api/geo/reverse?lat=91&lon=0')
    expect(res.status).toBe(400)
  })

  it('rejects out-of-range longitude', async () => {
    const res = await app.request('/api/geo/reverse?lat=0&lon=181')
    expect(res.status).toBe(400)
  })

  it('rejects non-numeric lat/lon', async () => {
    const res = await app.request('/api/geo/reverse?lat=abc&lon=11')
    expect(res.status).toBe(400)
  })
})
