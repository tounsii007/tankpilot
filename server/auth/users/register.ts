/*
 * User registration with password-policy checks and email-uniqueness guard.
 * Inserts a new users row and returns the freshly-loaded DTO on success.
 */

import { db } from '../../db'
import { hashPassword, passwordMeetsPolicy, randomToken } from '../hash'
import { isValidEmail, normalizeEmail, rowToDto, type UserDto } from './_shared'
import { findUserByEmail, findUserById } from './queries'

export interface RegisterInput {
  email: string
  password: string
  fullName?: string
}

export interface RegisterResult {
  ok: boolean
  user?: UserDto
  errors?: { email?: string; password?: string; general?: string }
}

export async function registerUser(input: RegisterInput): Promise<RegisterResult> {
  const email = normalizeEmail(input.email)
  if (!isValidEmail(email)) return { ok: false, errors: { email: 'Ungültige E-Mail-Adresse' } }

  const policy = passwordMeetsPolicy(input.password)
  if (!policy.ok) return { ok: false, errors: { password: policy.reasons.join(', ') } }

  const existing = findUserByEmail(email)
  if (existing) return { ok: false, errors: { email: 'E-Mail bereits registriert' } }

  const hash = await hashPassword(input.password)
  const id = randomToken(16)
  const now = Date.now()

  db.prepare(`
    INSERT INTO users (id, email, email_verified, password_hash, full_name, created_at, updated_at)
    VALUES (?, ?, 0, ?, ?, ?, ?)
  `).run(id, email, hash, input.fullName ?? null, now, now)

  const row = findUserById(id)!
  return { ok: true, user: rowToDto(row) }
}
