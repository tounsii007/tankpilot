/*
 * Shared user types and helpers — the DTO shape, row-to-DTO mapper, and
 * email normalisation/validation utilities used across the users/* modules.
 */

import type { UserRow } from '../../db'

export interface UserDto {
  id: string
  email: string
  emailVerified: boolean
  fullName: string | null
  avatarUrl: string | null
  oauthProvider: 'google' | null
  createdAt: number
}

export function rowToDto(row: UserRow): UserDto {
  return {
    id:            row.id,
    email:         row.email,
    emailVerified: row.email_verified === 1,
    fullName:      row.full_name,
    avatarUrl:     row.avatar_url,
    oauthProvider: row.oauth_provider as 'google' | null,
    createdAt:     row.created_at,
  }
}

const EMAIL_RE = /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase()
}

export function isValidEmail(email: string): boolean {
  return EMAIL_RE.test(email) && email.length <= 254
}

/** Constant-time helper — always do work even on missing user to mask timing. */
export const FAKE_HASH = '$2b$12$1234567890abcdefghijkLmnopqrstuvwxyzABCDEFGHIJKLMNOPQRST'
