import { Hono } from 'hono'
import { z } from 'zod'
import { searchAddress, reverseGeocode } from './nominatim'
import { rateLimit } from '../middleware/rateLimit'
import { parseQuery } from '../middleware/validate'
import { logger } from '../logger'

/**
 * /api/geo — server-side proxy for OSM Nominatim.
 *
 * Two endpoints:
 *   GET /api/geo/search?q=...&country=de,at&lang=de  → forward geocode
 *   GET /api/geo/reverse?lat=...&lon=...&lang=de     → reverse geocode
 *
 * Both go through a single rate limiter (15 requests/min/IP) — well under
 * Nominatim's "1 req/sec" guidance even if every user hits both endpoints,
 * because we cache results server-side. The limit is per-IP, so a single
 * curious user doesn't melt the cache for everyone else.
 */

const app = new Hono()

const limiter = rateLimit({ name: 'geo', max: 15, windowS: 60 })

const SearchQuery = z.object({
  q:       z.string().min(2).max(200),
  country: z.string().regex(/^[a-z,]{2,32}$/).optional(),
  lang:    z.enum(['de','en','fr']).optional(),
  limit:   z.coerce.number().int().min(1).max(10).optional(),
})

const ReverseQuery = z.object({
  lat:  z.coerce.number().min(-90).max(90),
  lon:  z.coerce.number().min(-180).max(180),
  lang: z.enum(['de','en','fr']).optional(),
  zoom: z.coerce.number().int().min(0).max(18).optional(),
})

app.use('*', limiter)

app.get('/search', async (c) => {
  const v = parseQuery(c, SearchQuery, { includeIssues: true })
  if (!v.ok) return v.response
  const { q, country, lang, limit } = v.data
  try {
    const results = await searchAddress(q, {
      countryCodes: country,
      language: lang,
      limit,
    })
    return c.json({ results })
  } catch (err) {
    logger.error({ err, q }, 'nominatim search failed')
    return c.json({ error: 'Geocoding fehlgeschlagen' }, 502)
  }
})

app.get('/reverse', async (c) => {
  const v = parseQuery(c, ReverseQuery, { includeIssues: true })
  if (!v.ok) return v.response
  const { lat, lon, lang, zoom } = v.data
  try {
    const result = await reverseGeocode(lat, lon, { language: lang, zoom })
    if (!result) return c.json({ result: null })
    return c.json({ result })
  } catch (err) {
    logger.error({ err, lat, lon }, 'nominatim reverse failed')
    return c.json({ error: 'Reverse-Geocoding fehlgeschlagen' }, 502)
  }
})

export default app
