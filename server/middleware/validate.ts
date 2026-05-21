import type { Context } from 'hono'
import type { ZodTypeAny, z } from 'zod'

/**
 * Tiny validation helpers used by every route file. Replaces this pattern,
 * which was duplicated ~25 times across server/{auth,billing,geo,user,...}/routes:
 *
 *     const body = await c.req.json().catch(() => null)
 *     const parsed = SomeSchema.safeParse(body)
 *     if (!parsed.success) return c.json({ error: 'Eingaben ungültig' }, 400)
 *     // use parsed.data
 *
 * with:
 *
 *     const v = await parseBody(c, SomeSchema)
 *     if (!v.ok) return v.response
 *     // use v.data
 *
 * Why not throw HTTPException? Hono's HTTPException only carries a status +
 * message; we lose the structured shape (`issues:` for debugging) and the
 * route file can no longer attach extra context to the 400 response. The
 * "tagged union" return keeps the failure path explicit and lets each route
 * customise the 400 body if it wants to.
 *
 * `includeIssues: true` attaches the flattened zod issues to the 400 response
 * — useful in dev / for the /api/geo public endpoints where a precise error
 * helps frontend developers. Default is false to avoid leaking schema shape
 * back to anonymous callers in production.
 */

const ERROR_MESSAGE = 'Eingaben ungültig'

type ParseResult<T extends ZodTypeAny> =
  | { ok: true;  data: z.infer<T> }
  | { ok: false; response: Response }

interface Options {
  /** Include zod's flattened error in the 400 body (default: false). */
  includeIssues?: boolean
}

/** Parse + validate JSON request body against a zod schema. */
export async function parseBody<T extends ZodTypeAny>(
  c: Context,
  schema: T,
  opts: Options = {},
): Promise<ParseResult<T>> {
  const body = await c.req.json().catch(() => null)
  const parsed = schema.safeParse(body)
  if (!parsed.success) {
    const payload = opts.includeIssues
      ? { error: ERROR_MESSAGE, issues: parsed.error.flatten() }
      : { error: ERROR_MESSAGE }
    return { ok: false, response: c.json(payload, 400) }
  }
  return { ok: true, data: parsed.data }
}

/** Parse + validate URL query parameters against a zod schema. */
export function parseQuery<T extends ZodTypeAny>(
  c: Context,
  schema: T,
  opts: Options = {},
): ParseResult<T> {
  const params = Object.fromEntries(new URL(c.req.url).searchParams)
  const parsed = schema.safeParse(params)
  if (!parsed.success) {
    const payload = opts.includeIssues
      ? { error: ERROR_MESSAGE, issues: parsed.error.issues }
      : { error: ERROR_MESSAGE }
    return { ok: false, response: c.json(payload, 400) }
  }
  return { ok: true, data: parsed.data }
}
