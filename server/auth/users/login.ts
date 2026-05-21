/*
 * Password login flow with timing-safe bcrypt compare even on missing user
 * and OAuth-only account detection. Returns a discriminated LoginResult.
 */

import { verifyPassword } from '../hash'
import { FAKE_HASH, rowToDto, type UserDto } from './_shared'
import { findUserByEmail } from './queries'

export interface LoginResult {
  ok: boolean
  user?: UserDto
  reason?: 'user_not_found' | 'invalid_password' | 'oauth_only'
}

export async function loginWithPassword(email: string, password: string): Promise<LoginResult> {
  const row = findUserByEmail(email)

  // Always perform a bcrypt compare to mitigate timing oracle on existence
  if (!row) {
    await verifyPassword(password, FAKE_HASH)
    return { ok: false, reason: 'user_not_found' }
  }

  if (!row.password_hash) {
    // User registered via OAuth only — no password set
    await verifyPassword(password, FAKE_HASH)
    return { ok: false, reason: 'oauth_only' }
  }

  const valid = await verifyPassword(password, row.password_hash)
  if (!valid) return { ok: false, reason: 'invalid_password' }

  return { ok: true, user: rowToDto(row) }
}
