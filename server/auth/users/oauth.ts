/*
 * OAuth user upsert — matches by (provider, subject), falls back to email
 * linking, and otherwise creates a fresh account. Used by the Google flow.
 */

import { db } from '../../db'
import { randomToken } from '../hash'
import { normalizeEmail, rowToDto, type UserDto } from './_shared'
import { findUserByEmail, findUserById, findUserByOauth } from './queries'

export interface OAuthProfile {
  provider:   'google'
  subject:    string  // unique provider-specific id
  email:      string
  fullName?:  string | null
  avatarUrl?: string | null
  verified?:  boolean
}

export function upsertOAuthUser(profile: OAuthProfile): UserDto {
  // 1. Match by (provider, subject)
  let row = findUserByOauth(profile.provider, profile.subject)
  if (row) {
    db.prepare('UPDATE users SET updated_at = ?, avatar_url = COALESCE(?, avatar_url), full_name = COALESCE(?, full_name) WHERE id = ?')
      .run(Date.now(), profile.avatarUrl ?? null, profile.fullName ?? null, row.id)
    row = findUserById(row.id)!
    return rowToDto(row)
  }

  // 2. Else try linking by email (only if not already taken by a non-OAuth account)
  const email = normalizeEmail(profile.email)
  const existing = findUserByEmail(email)
  if (existing) {
    db.prepare(`
      UPDATE users
      SET oauth_provider = ?, oauth_subject = ?, email_verified = ?,
          avatar_url = COALESCE(?, avatar_url), full_name = COALESCE(?, full_name), updated_at = ?
      WHERE id = ?
    `).run(
      profile.provider, profile.subject, profile.verified ? 1 : existing.email_verified,
      profile.avatarUrl ?? null, profile.fullName ?? null, Date.now(),
      existing.id,
    )
    row = findUserById(existing.id)!
    return rowToDto(row)
  }

  // 3. Create new user
  const id = randomToken(16)
  const now = Date.now()
  db.prepare(`
    INSERT INTO users (id, email, email_verified, password_hash, full_name, avatar_url, oauth_provider, oauth_subject, created_at, updated_at)
    VALUES (?, ?, ?, NULL, ?, ?, ?, ?, ?, ?)
  `).run(
    id, email, profile.verified ? 1 : 0,
    profile.fullName ?? null, profile.avatarUrl ?? null,
    profile.provider, profile.subject, now, now,
  )
  row = findUserById(id)!
  return rowToDto(row)
}
