/**
 * Pure payment-validation utilities. No side effects, fully unit-tested.
 * Production would replace these with Stripe Elements / SDK.
 */

export type PaymentMethod = 'card' | 'sepa' | 'paypal' | 'apple_pay' | 'google_pay'

export interface CardBrand {
  name: 'visa' | 'mastercard' | 'amex' | 'discover' | 'jcb' | 'diners' | 'unknown'
  maxLength: number
  cvcLength: number
}

/** Luhn algorithm — works for any card number length. */
export function luhnValid(digits: string): boolean {
  const cleaned = digits.replace(/\D/g, '')
  if (cleaned.length < 12) return false
  let sum = 0
  let alt = false
  for (let i = cleaned.length - 1; i >= 0; i--) {
    let n = parseInt(cleaned[i], 10)
    if (alt) {
      n *= 2
      if (n > 9) n -= 9
    }
    sum += n
    alt = !alt
  }
  return sum % 10 === 0
}

/** Detect card brand by prefix. */
export function detectCardBrand(digits: string): CardBrand {
  const c = digits.replace(/\D/g, '')
  if (/^4/.test(c))                                       return { name: 'visa',       maxLength: 16, cvcLength: 3 }
  if (/^(5[1-5]|2[2-7])/.test(c))                         return { name: 'mastercard', maxLength: 16, cvcLength: 3 }
  if (/^3[47]/.test(c))                                   return { name: 'amex',       maxLength: 15, cvcLength: 4 }
  if (/^6(?:011|5)/.test(c))                              return { name: 'discover',   maxLength: 16, cvcLength: 3 }
  if (/^35/.test(c))                                      return { name: 'jcb',        maxLength: 16, cvcLength: 3 }
  if (/^3(?:0[0-5]|[68])/.test(c))                        return { name: 'diners',     maxLength: 14, cvcLength: 3 }
  return { name: 'unknown', maxLength: 19, cvcLength: 3 }
}

/** Format card number with spaces grouped by brand (e.g. "4242 4242 4242 4242"). */
export function formatCardNumber(input: string): string {
  const digits = input.replace(/\D/g, '')
  const brand = detectCardBrand(digits)
  const truncated = digits.slice(0, brand.maxLength)
  if (brand.name === 'amex') {
    // AMEX format: 4-6-5
    return truncated.replace(/^(\d{0,4})(\d{0,6})(\d{0,5}).*$/, (_, a, b, c) =>
      [a, b, c].filter(Boolean).join(' ')
    )
  }
  // Default 4-4-4-4 grouping
  return truncated.replace(/(.{4})/g, '$1 ').trim()
}

/** Format expiry as MM/YY while typing. */
export function formatExpiry(input: string): string {
  const digits = input.replace(/\D/g, '').slice(0, 4)
  if (digits.length <= 2) return digits
  return `${digits.slice(0, 2)}/${digits.slice(2)}`
}

/** Validate expiry is MM/YY and in the future. */
export function expiryValid(value: string): boolean {
  const m = /^(\d{2})\/(\d{2})$/.exec(value.trim())
  if (!m) return false
  const month = parseInt(m[1], 10)
  const year  = 2000 + parseInt(m[2], 10)
  if (month < 1 || month > 12) return false
  // Last day of expiry month, 23:59:59
  const expiry = new Date(year, month, 0, 23, 59, 59).getTime()
  return expiry >= Date.now()
}

/** Validate CVC length matches brand. */
export function cvcValid(cvc: string, brand: CardBrand): boolean {
  const c = cvc.replace(/\D/g, '')
  return c.length === brand.cvcLength
}

/** IBAN validation — checksum + length. */
export function ibanValid(raw: string): boolean {
  const iban = raw.replace(/\s/g, '').toUpperCase()
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]+$/.test(iban)) return false
  // Length per country: DE=22, AT=20, CH=21, FR=27 (simplified — accept 15–34)
  if (iban.length < 15 || iban.length > 34) return false
  // Move first 4 chars to end and convert letters to numbers (A=10, …, Z=35)
  const rearranged = iban.slice(4) + iban.slice(0, 4)
  const numeric = rearranged.replace(/[A-Z]/g, (c) => String(c.charCodeAt(0) - 55))
  // mod 97 using long arithmetic (works in JS for any length)
  let remainder = 0
  for (const ch of numeric) {
    remainder = (remainder * 10 + parseInt(ch, 10)) % 97
  }
  return remainder === 1
}

/** Format IBAN with 4-char groups, e.g. "DE89 3704 0044 0532 0130 00". */
export function formatIban(input: string): string {
  return input.replace(/\s/g, '').toUpperCase().replace(/(.{4})/g, '$1 ').trim()
}

/** Validate German VAT-style postal codes (5 digits). Lenient for now. */
export function postalValid(value: string): boolean {
  return /^\d{4,6}$/.test(value.trim())
}

/** Compute tax + total from net amount (German 19% MwSt). */
export interface TotalBreakdown {
  net:   number
  tax:   number
  taxRate: number  // 0.19
  total: number
  discount: number
}

export function computeTotals(net: number, opts: { discount?: number; taxRate?: number } = {}): TotalBreakdown {
  const discount = opts.discount ?? 0
  const taxRate  = opts.taxRate  ?? 0.19
  const netAfterDiscount = Math.max(0, net - discount)
  const tax   = +(netAfterDiscount * taxRate).toFixed(2)
  const total = +(netAfterDiscount + tax).toFixed(2)
  return { net: netAfterDiscount, tax, taxRate, total, discount }
}

/** Promo-code lookup (mock). */
export const PROMO_CODES: Record<string, number> = {
  WELCOME:   0.50,
  TANK10:    1.00,
  YEARLY20:  2.00,
}

export function applyPromo(net: number, code: string): { discount: number; valid: boolean } {
  const upper = code.trim().toUpperCase()
  const reduction = PROMO_CODES[upper]
  if (!reduction) return { discount: 0, valid: false }
  return { discount: Math.min(reduction, net), valid: true }
}
