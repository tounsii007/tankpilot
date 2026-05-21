import { describe, it, expect } from 'vitest'
import {
  luhnValid, detectCardBrand, formatCardNumber, formatExpiry, expiryValid,
  cvcValid, ibanValid, formatIban, postalValid, computeTotals, applyPromo,
} from './payment'

describe('luhnValid', () => {
  it('accepts known valid test cards', () => {
    expect(luhnValid('4242 4242 4242 4242')).toBe(true)        // Visa
    expect(luhnValid('5555 5555 5555 4444')).toBe(true)        // Mastercard
    expect(luhnValid('378282246310005')).toBe(true)            // Amex
    expect(luhnValid('6011 1111 1111 1117')).toBe(true)        // Discover
  })

  it('rejects invalid card numbers', () => {
    expect(luhnValid('4242 4242 4242 4241')).toBe(false)
    expect(luhnValid('1234 5678 9012 3456')).toBe(false)
    expect(luhnValid('0000 0000 0000 0000')).toBe(true) // technically valid Luhn=0
  })

  it('rejects too-short numbers', () => {
    expect(luhnValid('4242')).toBe(false)
    expect(luhnValid('')).toBe(false)
  })
})

describe('detectCardBrand', () => {
  it('detects Visa', () => {
    expect(detectCardBrand('4242424242424242').name).toBe('visa')
    expect(detectCardBrand('4242').name).toBe('visa')
  })
  it('detects Mastercard', () => {
    expect(detectCardBrand('5555 5555 5555 4444').name).toBe('mastercard')
    expect(detectCardBrand('2221').name).toBe('mastercard')
  })
  it('detects Amex (15 digits, 4-digit CVC)', () => {
    const b = detectCardBrand('378282246310005')
    expect(b.name).toBe('amex')
    expect(b.maxLength).toBe(15)
    expect(b.cvcLength).toBe(4)
  })
  it('returns "unknown" for unrecognized prefixes', () => {
    expect(detectCardBrand('9999999999999').name).toBe('unknown')
  })
})

describe('formatCardNumber', () => {
  it('formats Visa as 4-4-4-4', () => {
    expect(formatCardNumber('4242424242424242')).toBe('4242 4242 4242 4242')
  })
  it('formats Amex as 4-6-5', () => {
    expect(formatCardNumber('378282246310005')).toBe('3782 822463 10005')
  })
  it('strips non-digits', () => {
    expect(formatCardNumber('4242-4242-4242-4242')).toBe('4242 4242 4242 4242')
    expect(formatCardNumber('abc4242 4242def')).toBe('4242 4242')
  })
  it('truncates to brand max length', () => {
    expect(formatCardNumber('378282246310005999999').replace(/\s/g, '')).toHaveLength(15)
  })
})

describe('formatExpiry', () => {
  it('inserts slash after month', () => {
    expect(formatExpiry('12')).toBe('12')
    expect(formatExpiry('1234')).toBe('12/34')
    expect(formatExpiry('05/29')).toBe('05/29')
  })
  it('strips non-digits', () => {
    expect(formatExpiry('abc12/25xyz')).toBe('12/25')
  })
  it('truncates to 4 digits', () => {
    expect(formatExpiry('12345678')).toBe('12/34')
  })
})

describe('expiryValid', () => {
  it('accepts future dates', () => {
    const next = new Date(Date.now() + 2 * 365 * 24 * 3600 * 1000)
    const mm = String(next.getMonth() + 1).padStart(2, '0')
    const yy = String(next.getFullYear()).slice(-2)
    expect(expiryValid(`${mm}/${yy}`)).toBe(true)
  })
  it('rejects past dates', () => {
    expect(expiryValid('01/20')).toBe(false)
  })
  it('rejects invalid months', () => {
    expect(expiryValid('13/30')).toBe(false)
    expect(expiryValid('00/30')).toBe(false)
  })
  it('rejects malformed input', () => {
    expect(expiryValid('1/30')).toBe(false)
    expect(expiryValid('abc')).toBe(false)
  })
})

describe('cvcValid', () => {
  const visa = detectCardBrand('4242424242424242')
  const amex = detectCardBrand('378282246310005')

  it('accepts 3-digit CVC for Visa', () => {
    expect(cvcValid('123', visa)).toBe(true)
    expect(cvcValid('12',  visa)).toBe(false)
    expect(cvcValid('1234', visa)).toBe(false)
  })

  it('requires 4-digit CVC for Amex', () => {
    expect(cvcValid('1234', amex)).toBe(true)
    expect(cvcValid('123',  amex)).toBe(false)
  })
})

describe('ibanValid', () => {
  it('accepts valid IBANs', () => {
    expect(ibanValid('DE89 3704 0044 0532 0130 00')).toBe(true)
    expect(ibanValid('AT611904300234573201')).toBe(true)
    expect(ibanValid('FR1420041010050500013M02606')).toBe(true)
  })

  it('rejects invalid IBANs', () => {
    expect(ibanValid('DE89 3704 0044 0532 0130 01')).toBe(false)
    expect(ibanValid('XX12345')).toBe(false)
    expect(ibanValid('')).toBe(false)
  })
})

describe('formatIban', () => {
  it('groups into 4-char chunks and uppercases', () => {
    expect(formatIban('de89370400440532013000')).toBe('DE89 3704 0044 0532 0130 00')
  })
})

describe('postalValid', () => {
  it('accepts 4-6 digits', () => {
    expect(postalValid('80331')).toBe(true)
    expect(postalValid('1010')).toBe(true)
    expect(postalValid('123456')).toBe(true)
  })
  it('rejects too short, too long, non-digits', () => {
    expect(postalValid('123')).toBe(false)
    expect(postalValid('1234567')).toBe(false)
    expect(postalValid('abc12')).toBe(false)
  })
})

describe('computeTotals', () => {
  it('applies 19% German VAT by default', () => {
    const r = computeTotals(10)
    expect(r.taxRate).toBe(0.19)
    expect(r.tax).toBe(1.90)
    expect(r.total).toBe(11.90)
    expect(r.net).toBe(10)
    expect(r.discount).toBe(0)
  })

  it('subtracts discount before tax', () => {
    const r = computeTotals(10, { discount: 2 })
    expect(r.net).toBe(8)
    expect(r.tax).toBe(1.52)
    expect(r.total).toBe(9.52)
    expect(r.discount).toBe(2)
  })

  it('caps net at 0 when discount exceeds net', () => {
    const r = computeTotals(5, { discount: 10 })
    expect(r.net).toBe(0)
    expect(r.tax).toBe(0)
    expect(r.total).toBe(0)
  })

  it('respects custom tax rate', () => {
    const r = computeTotals(100, { taxRate: 0.10 })
    expect(r.tax).toBe(10)
    expect(r.total).toBe(110)
  })
})

describe('applyPromo', () => {
  it('accepts known codes (case-insensitive)', () => {
    expect(applyPromo(10, 'WELCOME')).toEqual({ discount: 0.5, valid: true })
    expect(applyPromo(10, 'welcome')).toEqual({ discount: 0.5, valid: true })
    expect(applyPromo(10, ' Tank10 ')).toEqual({ discount: 1, valid: true })
  })

  it('rejects unknown codes', () => {
    expect(applyPromo(10, 'NOPE')).toEqual({ discount: 0, valid: false })
  })

  it('caps discount at net amount', () => {
    const r = applyPromo(0.25, 'TANK10')
    expect(r.discount).toBe(0.25)
    expect(r.valid).toBe(true)
  })
})
