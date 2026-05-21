/*
 * Shared helpers and constants used across multiple auth route files.
 * Keep this minimal: only utilities that are imported by two or more
 * sibling route modules belong here.
 */

export const FRONT_BASE = process.env.WEB_ORIGIN ?? 'http://localhost:5173'

export function clientIp(c: { req: { header: (k: string) => string | undefined } }) {
  return c.req.header('x-forwarded-for')?.split(',')[0]?.trim()
    ?? c.req.header('x-real-ip')
    ?? null
}
