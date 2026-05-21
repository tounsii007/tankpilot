import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { runMigrations } from './db/migrate'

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

  CREATE TABLE IF NOT EXISTS password_resets (
    token_hash      TEXT PRIMARY KEY,        -- SHA-256 of the raw reset token
    user_id         TEXT NOT NULL,
    created_at      INTEGER NOT NULL,
    expires_at      INTEGER NOT NULL,
    used_at         INTEGER,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_password_resets_user ON password_resets(user_id);

  CREATE TABLE IF NOT EXISTS email_verifications (
    token_hash      TEXT PRIMARY KEY,        -- SHA-256 of the raw token
    user_id         TEXT NOT NULL,
    email           TEXT NOT NULL,           -- snapshot — survives email change
    created_at      INTEGER NOT NULL,
    expires_at      INTEGER NOT NULL,
    used_at         INTEGER,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_email_verifications_user ON email_verifications(user_id);

  -- Outbox for "sent" emails — in dev mode we just log them; in prod a worker
  -- would dequeue and hand them to an SMTP relay.
  CREATE TABLE IF NOT EXISTS email_outbox (
    id              TEXT PRIMARY KEY,
    to_email        TEXT NOT NULL,
    template        TEXT NOT NULL,           -- 'password_reset' | 'email_verify' | 'welcome'
    subject         TEXT NOT NULL,
    body            TEXT NOT NULL,           -- plaintext, with one verification link
    metadata_json   TEXT,
    created_at      INTEGER NOT NULL,
    sent_at         INTEGER
  );

  CREATE INDEX IF NOT EXISTS idx_email_outbox_to ON email_outbox(to_email);
`)

/* ─── Versioned migrations ────────────────────────────────────────────────
 * The CREATE TABLE statements above are the legacy bootstrap (iter 1-15).
 * From iter 16 onward, NEW tables and ALTER TABLE statements live in
 * server/db/migrations/NNNN_*.sql and are applied by runMigrations() below.
 * The runner is idempotent: re-running on an existing database is a no-op,
 * and 0001_initial_baseline.sql uses IF NOT EXISTS for every statement so
 * pre-existing databases pick up the baseline cleanly.
 */
const _migResults = runMigrations(db)
const _migErrors  = _migResults.filter(r => r.status === 'error')
if (_migErrors.length > 0) {
  // Migrations should never fail silently — print and (in production) refuse to start
  // eslint-disable-next-line no-console
  console.error('[migrations] FAILED:', _migErrors)
  if (process.env.NODE_ENV === 'production') {
    throw new Error(`Refusing to start: ${_migErrors.length} migration(s) failed`)
  }
}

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
