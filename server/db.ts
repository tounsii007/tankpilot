import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'

const DB_PATH = process.env.DB_PATH ?? './server/data.db'

mkdirSync(dirname(DB_PATH), { recursive: true })

export const db = new DatabaseSync(DB_PATH)

db.exec('PRAGMA foreign_keys = ON;')
db.exec('PRAGMA journal_mode = WAL;')

/* ─── Schema migrations ──────────────────────────────────────────────────── */
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id              TEXT PRIMARY KEY,
    email           TEXT UNIQUE NOT NULL,
    email_verified  INTEGER NOT NULL DEFAULT 0,
    password_hash   TEXT,                       -- NULL for OAuth-only users
    full_name       TEXT,
    avatar_url      TEXT,
    oauth_provider  TEXT,                       -- 'google' | NULL
    oauth_subject   TEXT,                       -- Google "sub" claim
    created_at      INTEGER NOT NULL,
    updated_at      INTEGER NOT NULL,
    UNIQUE (oauth_provider, oauth_subject)
  );

  CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);

  CREATE TABLE IF NOT EXISTS sessions (
    id              TEXT PRIMARY KEY,
    user_id         TEXT NOT NULL,
    token_hash      TEXT UNIQUE NOT NULL,        -- SHA-256 of refresh token
    user_agent      TEXT,
    ip              TEXT,
    created_at      INTEGER NOT NULL,
    last_used_at    INTEGER NOT NULL,
    expires_at      INTEGER NOT NULL,
    revoked_at      INTEGER,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
  CREATE INDEX IF NOT EXISTS idx_sessions_token ON sessions(token_hash);

  CREATE TABLE IF NOT EXISTS login_events (
    id              TEXT PRIMARY KEY,
    user_id         TEXT,                        -- NULL for failed login (email not found)
    email           TEXT NOT NULL,
    event_type      TEXT NOT NULL,               -- 'login_success' | 'login_failed' | 'logout' | 'register' | 'oauth_login'
    provider        TEXT,                        -- 'password' | 'google'
    success         INTEGER NOT NULL,            -- 0 | 1
    failure_reason  TEXT,                        -- 'invalid_password' | 'user_not_found' | 'account_locked'
    user_agent      TEXT,
    ip              TEXT,
    created_at      INTEGER NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
  );

  CREATE INDEX IF NOT EXISTS idx_login_events_user ON login_events(user_id);
  CREATE INDEX IF NOT EXISTS idx_login_events_email ON login_events(email);
  CREATE INDEX IF NOT EXISTS idx_login_events_created ON login_events(created_at DESC);

  CREATE TABLE IF NOT EXISTS oauth_states (
    state           TEXT PRIMARY KEY,
    code_verifier   TEXT NOT NULL,
    redirect_to     TEXT,
    created_at      INTEGER NOT NULL,
    expires_at      INTEGER NOT NULL
  );
`)

/* ─── Types ──────────────────────────────────────────────────────────────── */
export interface UserRow {
  id: string
  email: string
  email_verified: number
  password_hash: string | null
  full_name: string | null
  avatar_url: string | null
  oauth_provider: string | null
  oauth_subject: string | null
  created_at: number
  updated_at: number
}

export interface SessionRow {
  id: string
  user_id: string
  token_hash: string
  user_agent: string | null
  ip: string | null
  created_at: number
  last_used_at: number
  expires_at: number
  revoked_at: number | null
}

export interface LoginEventRow {
  id: string
  user_id: string | null
  email: string
  event_type: 'login_success' | 'login_failed' | 'logout' | 'register' | 'oauth_login'
  provider: 'password' | 'google' | null
  success: number
  failure_reason: string | null
  user_agent: string | null
  ip: string | null
  created_at: number
}
