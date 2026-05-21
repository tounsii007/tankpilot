import { describe, it, expect } from 'vitest'
import { Hono } from 'hono'
import { z } from 'zod'
import { parseBody, parseQuery } from './validate'

/**
 * The helpers are tiny — we exercise them through a throwaway Hono app
 * because their behaviour (status code, response body shape) is the
 * contract every route file depends on.
 */

describe('parseBody', () => {
  it('returns ok=true + typed data for valid JSON', async () => {
    const schema = z.object({ name: z.string().min(1), age: z.number().int() })
    const app = new Hono()
    app.post('/echo', async (c) => {
      const v = await parseBody(c, schema)
      if (!v.ok) return v.response
      return c.json({ got: v.data })
    })
    const res = await app.request('/echo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'Ada', age: 33 }) })
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ got: { name: 'Ada', age: 33 } })
  })

  it('returns 400 + {error} for an invalid body', async () => {
    const schema = z.object({ name: z.string().min(1) })
    const app = new Hono()
    app.post('/echo', async (c) => {
      const v = await parseBody(c, schema)
      if (!v.ok) return v.response
      return c.json({ got: v.data })
    })
    const res = await app.request('/echo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: '' }) })
    expect(res.status).toBe(400)
    const body = await res.json() as { error: string; issues?: unknown }
    expect(body.error).toBe('Eingaben ungültig')
    expect(body.issues).toBeUndefined()  // default: no leak
  })

  it('returns 400 for a non-JSON body (caught silently)', async () => {
    const schema = z.object({ name: z.string() })
    const app = new Hono()
    app.post('/echo', async (c) => {
      const v = await parseBody(c, schema)
      if (!v.ok) return v.response
      return c.json({ got: v.data })
    })
    const res = await app.request('/echo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: 'not-json' })
    expect(res.status).toBe(400)
  })

  it('includes flattened issues when includeIssues=true', async () => {
    const schema = z.object({ name: z.string().min(2) })
    const app = new Hono()
    app.post('/echo', async (c) => {
      const v = await parseBody(c, schema, { includeIssues: true })
      if (!v.ok) return v.response
      return c.json({ got: v.data })
    })
    const res = await app.request('/echo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'A' }) })
    const body = await res.json() as { error: string; issues: { fieldErrors: Record<string, string[]> } }
    expect(body.issues.fieldErrors.name).toBeTruthy()
  })
})

describe('parseQuery', () => {
  it('returns ok=true + coerced data for valid query params', async () => {
    const schema = z.object({ limit: z.coerce.number().int().min(1) })
    const app = new Hono()
    app.get('/list', (c) => {
      const v = parseQuery(c, schema)
      if (!v.ok) return v.response
      return c.json({ limit: v.data.limit })
    })
    const res = await app.request('/list?limit=5')
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ limit: 5 })
  })

  it('returns 400 + {error} for an invalid query', async () => {
    const schema = z.object({ limit: z.coerce.number().int().min(1) })
    const app = new Hono()
    app.get('/list', (c) => {
      const v = parseQuery(c, schema)
      if (!v.ok) return v.response
      return c.json({ limit: v.data.limit })
    })
    const res = await app.request('/list?limit=abc')
    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({ error: 'Eingaben ungültig' })
  })

  it('includes zod issues when includeIssues=true', async () => {
    const schema = z.object({ q: z.string().min(3) })
    const app = new Hono()
    app.get('/s', (c) => {
      const v = parseQuery(c, schema, { includeIssues: true })
      if (!v.ok) return v.response
      return c.json({ q: v.data.q })
    })
    const res = await app.request('/s?q=ab')
    const body = await res.json() as { error: string; issues: unknown[] }
    expect(Array.isArray(body.issues)).toBe(true)
    expect(body.issues.length).toBeGreaterThan(0)
  })
})
