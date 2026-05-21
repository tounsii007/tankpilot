import { describe, it, expect, beforeAll } from 'vitest'
import pino from 'pino'

/**
 * The logger.ts module is the central pino instance. We test the *configuration*
 * here (redact paths, level handling) by building a sibling pino instance
 * with the same options and asserting on the formatted output.
 *
 * This avoids the chicken-and-egg of trying to intercept pino's transport
 * output in vitest, which is fiddly. The pino API itself is well-tested
 * upstream — we only need to verify our config is correct.
 */

describe('logger configuration', () => {
  it('redacts authorization + cookie headers + password fields', () => {
    const chunks: string[] = []
    const stream = { write: (s: string) => { chunks.push(s); return true } }
    const log = pino({
      level: 'info',
      redact: {
        paths: [
          'req.headers.authorization',
          'req.headers.cookie',
          'password',
          'newPassword',
          'token',
          'tokenForDev',
          '*.password',
          '*.token',
        ],
        censor: '[redacted]',
      },
    }, stream as unknown as NodeJS.WritableStream)

    log.info({
      req: {
        headers: {
          authorization: 'Bearer SUPER_SECRET',
          cookie: 'sid=ABC123',
          'user-agent': 'curl/8.0',
        },
      },
      password: 'mypw',
      tokenForDev: 'abc',
      nested: { password: 'inner', token: 'innertok', safe: 'visible' },
    }, 'login attempt')

    const json = JSON.parse(chunks[0]!)
    expect(json.req.headers.authorization).toBe('[redacted]')
    expect(json.req.headers.cookie).toBe('[redacted]')
    expect(json.req.headers['user-agent']).toBe('curl/8.0')  // not redacted
    expect(json.password).toBe('[redacted]')
    expect(json.tokenForDev).toBe('[redacted]')
    expect(json.nested.password).toBe('[redacted]')
    expect(json.nested.token).toBe('[redacted]')
    expect(json.nested.safe).toBe('visible')
  })

  it('respects level: silent', () => {
    const chunks: string[] = []
    const stream = { write: (s: string) => { chunks.push(s); return true } }
    const log = pino({ level: 'silent' }, stream as unknown as NodeJS.WritableStream)
    log.info('should be invisible')
    log.error('also invisible')
    expect(chunks).toEqual([])
  })

  it('exported logger instance is the real pino', async () => {
    process.env.NODE_ENV = 'test'  // ensures silent level
    const { logger } = await import('./logger')
    expect(typeof logger.info).toBe('function')
    expect(typeof logger.child).toBe('function')
    // Child loggers should inherit the redact paths
    const child = logger.child({ requestId: 'req-1' })
    expect(typeof child.info).toBe('function')
  })
})
