/**
 * Lightweight typed fetch wrapper.
 * - Always sends credentials so cookie-based auth works.
 * - Auto-refreshes access token on 401, then retries the original request once.
 * - Surfaces backend error payloads as ApiError.
 */

export class ApiError extends Error {
  status: number
  body: unknown
  constructor(status: number, message: string, body: unknown) {
    super(message)
    this.status = status
    this.body = body
    this.name = 'ApiError'
  }
}

interface ApiOpts extends Omit<RequestInit, 'body'> {
  body?: unknown
  /** Skip token refresh + retry on 401. Used internally by /auth/refresh. */
  skipAuthRetry?: boolean
}

let refreshInFlight: Promise<boolean> | null = null

export async function api<T = unknown>(path: string, opts: ApiOpts = {}): Promise<T> {
  const { body, skipAuthRetry, headers, ...rest } = opts

  const init: RequestInit = {
    credentials: 'include',
    method: rest.method ?? (body ? 'POST' : 'GET'),
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'X-Requested-With': 'fetch',  // CSRF guard accepts XHR / fetch label
      ...(headers as Record<string, string> | undefined),
    },
    ...rest,
  }
  if (body !== undefined) init.body = JSON.stringify(body)

  const res = await fetch(path, init)

  // Auto-refresh on 401, then retry once
  if (res.status === 401 && !skipAuthRetry && path !== '/api/auth/refresh' && path !== '/api/auth/login') {
    const refreshed = await ensureRefreshed()
    if (refreshed) {
      const retry = await fetch(path, init)
      return finalize<T>(retry)
    }
  }

  return finalize<T>(res)
}

async function finalize<T>(res: Response): Promise<T> {
  if (res.status === 204) return undefined as T
  const ct = res.headers.get('content-type') ?? ''
  const isJson = ct.includes('application/json')
  const payload = isJson ? await res.json().catch(() => null) : await res.text().catch(() => null)

  if (!res.ok) {
    const msg =
      isJson && payload && typeof payload === 'object' && 'error' in (payload as Record<string, unknown>)
        ? String((payload as Record<string, unknown>).error)
        : `HTTP ${res.status}`
    throw new ApiError(res.status, msg, payload)
  }
  return payload as T
}

async function ensureRefreshed(): Promise<boolean> {
  if (refreshInFlight) return refreshInFlight
  refreshInFlight = (async () => {
    try {
      await api('/api/auth/refresh', { method: 'POST', skipAuthRetry: true })
      return true
    } catch {
      return false
    } finally {
      // Allow next call to attempt refresh again later
      setTimeout(() => { refreshInFlight = null }, 0)
    }
  })()
  return refreshInFlight
}
