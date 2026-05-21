import { randomToken } from '../auth/hash'

/**
 * PayPal Orders v2 wrapper — supports either real PayPal sandbox/live or
 * a deterministic mock that mimics the same response shape.
 *
 * Frontend uses @paypal/react-paypal-js Smart Buttons; their SDK handles
 * the UI redirect / popup. Our backend is responsible for:
 *   1. /paypal/create-order   → returns { id }
 *   2. /paypal/capture-order  → after buyer approves, captures the funds
 */

export const PAYPAL_CLIENT_ID = process.env.PAYPAL_CLIENT_ID ?? ''
export const PAYPAL_SECRET    = process.env.PAYPAL_SECRET    ?? ''
export const PAYPAL_BASE      = process.env.PAYPAL_BASE
                              ?? 'https://api-m.sandbox.paypal.com'
export const PAYPAL_MOCK_MODE = !PAYPAL_CLIENT_ID || !PAYPAL_SECRET

let cachedToken: { value: string; expiresAt: number } | null = null

async function getAccessToken(): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) return cachedToken.value
  const res = await fetch(`${PAYPAL_BASE}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      Authorization: 'Basic ' + Buffer.from(`${PAYPAL_CLIENT_ID}:${PAYPAL_SECRET}`).toString('base64'),
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
  })
  if (!res.ok) throw new Error(`PayPal token failed: ${res.status}`)
  const json = await res.json() as { access_token: string; expires_in: number }
  cachedToken = { value: json.access_token, expiresAt: Date.now() + json.expires_in * 1000 }
  return cachedToken.value
}

export interface CreateOrderInput {
  amountCents: number
  currency:    string  // 'EUR' | 'USD' | …
  description: string
  userId:      string
}

export async function createOrder(input: CreateOrderInput): Promise<{ id: string }> {
  if (PAYPAL_MOCK_MODE) {
    const id = `PAYPAL_MOCK_${randomToken(8)}`
    return { id }
  }
  const token = await getAccessToken()
  const res = await fetch(`${PAYPAL_BASE}/v2/checkout/orders`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      intent: 'CAPTURE',
      purchase_units: [{
        amount: {
          currency_code: input.currency.toUpperCase(),
          value: (input.amountCents / 100).toFixed(2),
        },
        description: input.description,
        custom_id: input.userId,
      }],
      application_context: {
        brand_name: 'TankPilot',
        user_action: 'PAY_NOW',
        shipping_preference: 'NO_SHIPPING',
      },
    }),
  })
  if (!res.ok) {
    const text = await res.text()
    throw new Error(`PayPal create-order failed: ${res.status} ${text}`)
  }
  const json = await res.json() as { id: string }
  return { id: json.id }
}

export interface CapturedOrder {
  id: string
  status: 'COMPLETED' | 'FAILED' | 'PENDING' | string
  payerEmail: string | null
  amountCents: number
  currency: string
}

export async function captureOrder(orderId: string): Promise<CapturedOrder> {
  if (PAYPAL_MOCK_MODE) {
    if (!orderId.startsWith('PAYPAL_MOCK_')) {
      throw new Error('Invalid mock order id')
    }
    return {
      id:          orderId,
      status:      'COMPLETED',
      payerEmail:  'sandbox.buyer@example.com',
      amountCents: 0,  // caller overrides from quote
      currency:    'EUR',
    }
  }

  const token = await getAccessToken()
  const res = await fetch(`${PAYPAL_BASE}/v2/checkout/orders/${encodeURIComponent(orderId)}/capture`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  })
  if (!res.ok) {
    const text = await res.text()
    throw new Error(`PayPal capture failed: ${res.status} ${text}`)
  }
  const json = await res.json() as {
    id: string; status: string
    payer?: { email_address?: string }
    purchase_units: Array<{
      payments?: { captures?: Array<{ amount?: { value?: string; currency_code?: string } }> }
    }>
  }
  const cap = json.purchase_units?.[0]?.payments?.captures?.[0]
  return {
    id: json.id,
    status: json.status,
    payerEmail: json.payer?.email_address ?? null,
    amountCents: cap?.amount?.value ? Math.round(parseFloat(cap.amount.value) * 100) : 0,
    currency: cap?.amount?.currency_code ?? 'EUR',
  }
}
