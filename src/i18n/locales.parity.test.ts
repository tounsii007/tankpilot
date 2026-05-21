import { describe, it, expect } from 'vitest'
import { de } from './locales/de'
import { en } from './locales/en'
import { fr } from './locales/fr'

/**
 * Guards locale parity. TypeScript already enforces that EN/FR contain every
 * key from DE (they're typed `Record<TranslationKey, string>`), but it does
 * NOT catch:
 *   - placeholder ({var}) mismatches across locales
 *   - empty / whitespace-only values
 *   - non-string accidents
 *
 * This test does. Keep it cheap (no IO) so it runs on every CI invocation.
 */

const DICTS = { de, en, fr } as const
const LOCALES = Object.keys(DICTS) as Array<keyof typeof DICTS>

function placeholdersOf(s: string): string[] {
  return Array.from(s.matchAll(/\{([a-zA-Z0-9_]+)\}/g)).map(m => m[1]!).sort()
}

describe('i18n locale parity', () => {
  it('all dictionaries have the same set of keys', () => {
    const deKeys = Object.keys(de).sort()
    for (const loc of LOCALES) {
      const keys = Object.keys(DICTS[loc]).sort()
      expect(keys, `locale "${loc}" missing/extra keys vs de`).toEqual(deKeys)
    }
  })

  it('every value is a non-empty string', () => {
    for (const loc of LOCALES) {
      const dict = DICTS[loc] as Record<string, unknown>
      for (const [key, val] of Object.entries(dict)) {
        expect(typeof val, `${loc}:${key} not a string`).toBe('string')
        expect((val as string).trim(), `${loc}:${key} is empty/whitespace`).not.toBe('')
      }
    }
  })

  it('placeholders ({var}) match across locales', () => {
    for (const key of Object.keys(de) as Array<keyof typeof de>) {
      const deVars = placeholdersOf(de[key])
      for (const loc of LOCALES) {
        if (loc === 'de') continue
        const otherVars = placeholdersOf(DICTS[loc][key])
        expect(otherVars, `${loc}:${String(key)} placeholders differ from de`).toEqual(deVars)
      }
    }
  })
})
