import { describe, it, expect } from 'vitest'
import { parseUserAgent, relativeTime, maskIp } from './userAgent'

describe('parseUserAgent', () => {
  it('detects Chrome on Mac', () => {
    const r = parseUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36')
    expect(r.device).toBe('Mac')
    expect(r.os).toMatch(/macOS/)
    expect(r.browser).toBe('Chrome 134')
    expect(r.isMobile).toBe(false)
  })

  it('detects Safari on iPhone', () => {
    const r = parseUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_3 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.3 Mobile/15E148 Safari/604.1')
    expect(r.device).toBe('iPhone')
    expect(r.os).toMatch(/iOS 17/)
    expect(r.browser).toMatch(/Safari/)
    expect(r.isMobile).toBe(true)
  })

  it('detects Edge on Windows', () => {
    const r = parseUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36 Edg/134.0.0.0')
    expect(r.device).toBe('Windows PC')
    expect(r.os).toMatch(/Windows/)
    expect(r.browser).toBe('Edge 134')
  })

  it('detects Firefox on Linux', () => {
    const r = parseUserAgent('Mozilla/5.0 (X11; Linux x86_64; rv:120.0) Gecko/20100101 Firefox/120.0')
    expect(r.device).toBe('Linux')
    expect(r.browser).toBe('Firefox 120')
  })

  it('detects Android Chrome', () => {
    const r = parseUserAgent('Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Mobile Safari/537.36')
    expect(r.device).toBe('Android')
    expect(r.os).toMatch(/Android 14/)
    expect(r.isMobile).toBe(true)
  })

  it('handles missing / null UA gracefully', () => {
    expect(parseUserAgent(null).device).toBe('Unbekanntes Gerät')
    expect(parseUserAgent('').browser).toBe('—')
  })

  it('recognizes curl', () => {
    expect(parseUserAgent('curl/8.18.0').browser).toBe('curl')
  })
})

describe('relativeTime', () => {
  const now = new Date('2026-05-21T12:00:00Z').getTime()
  it('< 60s → "gerade eben"', () => {
    expect(relativeTime(now - 5_000, now)).toBe('gerade eben')
  })
  it('minutes', () => {
    expect(relativeTime(now - 5 * 60_000, now)).toBe('vor 5 Min')
  })
  it('hours', () => {
    expect(relativeTime(now - 3 * 3600_000, now)).toBe('vor 3 Std')
  })
  it('days', () => {
    expect(relativeTime(now - 2 * 86400_000, now)).toBe('vor 2 Tagen')
    expect(relativeTime(now - 1 * 86400_000, now)).toBe('vor 1 Tag')
  })
  it('months', () => {
    expect(relativeTime(now - 60 * 86400_000, now)).toMatch(/vor \d+ Monate?n?/)
  })
})

describe('maskIp', () => {
  it('masks IPv4 third octet', () => {
    expect(maskIp('85.214.10.42')).toBe('85.214.•••.42')
  })
  it('masks IPv6 middle', () => {
    expect(maskIp('2001:db8::1')).toContain('•••')
  })
  it('null → em-dash', () => {
    expect(maskIp(null)).toBe('—')
  })
})
