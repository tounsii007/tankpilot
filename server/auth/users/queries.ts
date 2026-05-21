/*
 * Read-only user lookups by email, id, or (oauth provider, subject).
 * Returns raw UserRow objects — callers map to DTO via rowToDto when needed.
 */

import { db, type UserRow } from '../../db'
import { normalizeEmail } from './_shared'

export function findUserByEmail(email: string): UserRow | null {
  const row = db.prepare('SELECT * FROM users WHERE email = ?').get(normalizeEmail(email))
  return row ? (row as unknown as UserRow) : null
}

export function findUserById(id: string): UserRow | null {
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(id)
  return row ? (row as unknown as UserRow) : null
}

export function findUserByOauth(provider: string, subject: string): UserRow | null {
  const row = db.prepare('SELECT * FROM users WHERE oauth_provider = ? AND oauth_subject = ?')
    .get(provider, subject)
  return row ? (row as unknown as UserRow) : null
}
