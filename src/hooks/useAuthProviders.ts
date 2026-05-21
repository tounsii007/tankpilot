import { useEffect, useState } from 'react'
import { api } from '../api/client'

export interface AuthProviders {
  google: { enabled: boolean; mock: boolean }
}

let cache: AuthProviders | null = null
let inFlight: Promise<AuthProviders> | null = null

/** Cached fetch of /api/auth/providers — small payload, queried once per page load. */
export function useAuthProviders(): AuthProviders | null {
  const [providers, setProviders] = useState<AuthProviders | null>(cache)

  useEffect(() => {
    if (cache) { setProviders(cache); return }
    if (!inFlight) {
      inFlight = api<AuthProviders>('/api/auth/providers').catch(() => ({ google: { enabled: false, mock: false } }))
    }
    inFlight.then(p => { cache = p; setProviders(p) })
  }, [])

  return providers
}
