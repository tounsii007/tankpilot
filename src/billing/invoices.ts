export interface Invoice {
  id: string
  number: string
  date: string  // ISO
  description: string
  amountNet: number
  amountTax: number
  amountTotal: number
  currency: 'EUR' | 'USD' | 'CHF' | 'GBP'
  status: 'paid' | 'pending' | 'failed' | 'refunded'
  pdfUrl: string
  paymentMethod: string
}

/**
 * Generate mock invoice history for the current user.
 * In production this comes from the billing backend.
 */
export function generateMockInvoices(planId: string, monthsBack = 6): Invoice[] {
  if (planId === 'free') return []
  const baseAmount = planId === 'pro' ? 9.99 : 3.99
  const now = new Date()
  const list: Invoice[] = []
  for (let i = 0; i < monthsBack; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
    const taxRate = 0.19
    const tax = +(baseAmount * taxRate).toFixed(2)
    const total = +(baseAmount + tax).toFixed(2)
    list.push({
      id: `inv_${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}`,
      number: `TP-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${(1000 + i).toString()}`,
      date: d.toISOString(),
      description: `TankPilot ${planId === 'pro' ? 'Pro' : 'Plus'} — ${d.toLocaleDateString('de-DE', { month: 'long', year: 'numeric' })}`,
      amountNet: baseAmount,
      amountTax: tax,
      amountTotal: total,
      currency: 'EUR',
      status: i === 0 && Math.random() > 0.9 ? 'pending' : 'paid',
      pdfUrl: '#',
      paymentMethod: '•••• 4242',
    })
  }
  return list
}

export interface PaymentMethodStored {
  id: string
  type: 'card' | 'sepa' | 'paypal'
  label: string         // "Visa •••• 4242"
  expiry?: string       // "12/28"
  isDefault: boolean
  addedAt: string       // ISO
}

export const DEFAULT_PAYMENT_METHODS: PaymentMethodStored[] = [
  {
    id: 'pm_1', type: 'card', label: 'Visa •••• 4242', expiry: '12/28',
    isDefault: true, addedAt: new Date(Date.now() - 86400 * 1000 * 60).toISOString(),
  },
]
