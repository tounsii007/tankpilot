import type { Context, Next } from 'hono'
import { logger } from '../logger'

/**
 * Replaces hono's stock `logger()` middleware. Differences:
 *  - Emits structured JSON (or pretty-printed dev) via pino instead of `console.log`
 *  - Includes the per-request `requestId` set by requestId middleware
 *  - Logs request method, path, status, durationMs
 *  - Skips noise paths (e.g. /api/health) below INFO so log aggregators
 *    don't get spammed by k8s liveness probes
 *
 * Must be installed AFTER the requestId middleware so the id is available.
 */

const NOISY_PATHS = new Set<string>([
  '/api/health',
])

export async function httpLogger(c: Context, next: Next) {
  const start = Date.now()
  const requestId = ((c as unknown as { get: (k: string) => string | undefined }).get('requestId')) ?? '-'
  const method = c.req.method
  const path = new URL(c.req.url).pathname

  // Bind requestId to a child logger for the entire request lifecycle
  const log = logger.child({ requestId, method, path })

  try {
    await next()
  } catch (err) {
    log.error({ err, durationMs: Date.now() - start }, 'request failed')
    throw err
  }

  const durationMs = Date.now() - start
  const status = c.res.status

  if (NOISY_PATHS.has(path) && status < 400) {
    log.debug({ status, durationMs }, 'request')
    return
  }

  // 5xx → error, 4xx → warn, rest → info
  if (status >= 500)      log.error({ status, durationMs }, 'request')
  else if (status >= 400) log.warn({ status, durationMs }, 'request')
  else                    log.info({ status, durationMs }, 'request')
}
