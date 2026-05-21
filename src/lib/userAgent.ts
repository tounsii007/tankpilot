/**
 * Tiny user-agent parser — extracts a friendly device + browser label.
 * Not exhaustive; covers the major desktop + mobile cases we want to display.
 */

export interface ParsedUA {
  device: string       // "MacBook", "iPhone", "Windows PC", …
  os: string           // "macOS", "iOS 17", "Windows 11", …
  browser: string      // "Chrome 134", "Safari", "Firefox", …
  isMobile: boolean
}

export function parseUserAgent(ua: string | null | undefined): ParsedUA {
  if (!ua) return { device: 'Unbekanntes Gerät', os: '—', browser: '—', isMobile: false }

  const isAndroid = /android/i.test(ua)
  const isiPhone  = /iphone/i.test(ua)
  const isiPad    = /ipad/i.test(ua)
  const isMac     = /mac os x|macintosh/i.test(ua) && !isiPhone && !isiPad
  const isWin     = /windows nt/i.test(ua)
  const isLinux   = /linux/i.test(ua) && !isAndroid

  let device = 'Unbekanntes Gerät'
  if (isiPhone)      device = 'iPhone'
  else if (isiPad)   device = 'iPad'
  else if (isAndroid) device = 'Android'
  else if (isMac)    device = 'Mac'
  else if (isWin)    device = 'Windows PC'
  else if (isLinux)  device = 'Linux'

  let os = '—'
  if (isWin) {
    const m = /windows nt ([\d.]+)/i.exec(ua)
    const ver = m?.[1]
    os = ver === '10.0' ? 'Windows 10/11' : `Windows ${ver ?? ''}`.trim()
  } else if (isMac) {
    const m = /mac os x ([\d_]+)/i.exec(ua)
    os = m ? `macOS ${m[1].replace(/_/g, '.')}` : 'macOS'
  } else if (isiPhone || isiPad) {
    const m = /os ([\d_]+) like mac/i.exec(ua)
    os = m ? `iOS ${m[1].replace(/_/g, '.')}` : 'iOS'
  } else if (isAndroid) {
    const m = /android ([\d.]+)/i.exec(ua)
    os = m ? `Android ${m[1]}` : 'Android'
  } else if (isLinux) {
    os = 'Linux'
  }

  let browser = '—'
  const edgeM = /edg\/([\d.]+)/i.exec(ua)
  const operaM = /(?:opr|opera)\/([\d.]+)/i.exec(ua)
  const ffM    = /firefox\/([\d.]+)/i.exec(ua)
  const cM     = /chrome\/([\d.]+)/i.exec(ua)
  const sM     = /version\/([\d.]+).*safari/i.exec(ua)
  if      (edgeM)  browser = `Edge ${edgeM[1].split('.')[0]}`
  else if (operaM) browser = `Opera ${operaM[1].split('.')[0]}`
  else if (ffM)    browser = `Firefox ${ffM[1].split('.')[0]}`
  else if (cM)     browser = `Chrome ${cM[1].split('.')[0]}`
  else if (sM)     browser = `Safari ${sM[1].split('.')[0]}`
  else if (/curl/i.test(ua)) browser = 'curl'
  else if (/postman/i.test(ua)) browser = 'Postman'

  return { device, os, browser, isMobile: isiPhone || isAndroid }
}

export function relativeTime(ms: number, now: number = Date.now()): string {
  const delta = Math.max(0, now - ms)
  const sec = Math.round(delta / 1000)
  if (sec < 60)   return 'gerade eben'
  const min = Math.round(sec / 60)
  if (min < 60)   return `vor ${min} Min`
  const h = Math.round(min / 60)
  if (h < 24)     return `vor ${h} Std`
  const d = Math.round(h / 24)
  if (d < 30)     return `vor ${d} Tag${d === 1 ? '' : 'en'}`
  const mo = Math.round(d / 30)
  if (mo < 12)    return `vor ${mo} Monat${mo === 1 ? '' : 'en'}`
  const y = Math.round(mo / 12)
  return `vor ${y} Jahr${y === 1 ? '' : 'en'}`
}

/** Mask "85.214.10.42" → "85.214.•••.42". */
export function maskIp(ip: string | null): string {
  if (!ip) return '—'
  // IPv4
  const v4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(ip)
  if (v4) return `${v4[1]}.${v4[2]}.•••.${v4[4]}`
  // IPv6 — keep first segment + ::xxxx
  if (ip.includes(':')) {
    const parts = ip.split(':').filter(Boolean)
    if (parts.length >= 2) return `${parts[0]}:•••:${parts[parts.length - 1]}`
  }
  return ip
}
