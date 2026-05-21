import { useEffect, useState } from 'react'
import { api } from '../api/client'

export interface BillingConfig {
  stripe: { enabled: boolean; mock: boolean; publishableKey: string | null }
  paypal: { enabled: boolean; mock: boolean; clientId: string }
}

let cache: BillingConfig | null = null
let inFlight: Promise<BillingConfig> | null = null

export function useBillingConfig(): BillingConfig | null {
  const [config, setConfig] = useState<BillingConfig | null>(cache)

  useEffect(() => {
    if (cache) { setConfig(cache); return }
    if (!inFlight) {
      inFlight = api<BillingConfig>('/api/billing/config').catch(() => ({
        stripe: { enabled: true, mock: true, publishableKey: null },
        paypal: { enabled: true, mock: true, clientId: 'sb' },
      }))
    }
    inFlight.then(c => { cache = c; setConfig(c) })
  }, [])

  return config
}
