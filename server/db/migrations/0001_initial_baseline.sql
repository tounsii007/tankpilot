-- 0001_initial_baseline.sql
--
-- Records the baseline schema as of iter 16. All these CREATE TABLE
-- statements are also present in their respective module db.ts files
-- and use IF NOT EXISTS, so re-running this migration on a database
-- that was created by the old per-module bootstraps is a safe no-op.
--
-- From iter 16 onward, NEW tables and ALTER TABLE statements should be
-- added as new numbered files (e.g. 0002_add_xxx_table.sql) instead of
-- inline in the module db.ts files.

-- Users + sessions + audit log
CREATE TABLE IF NOT EXISTS users (
  id              TEXT PRIMARY KEY,
  email           TEXT UNIQUE NOT NULL,
  email_verified  INTEGER NOT NULL DEFAULT 0,
  password_hash   TEXT,
  full_name       TEXT,
  avatar_url      TEXT,
  oauth_provider  TEXT,
  oauth_subject   TEXT,
  created_at      INTEGER NOT NULL,
  updated_at      INTEGER NOT NULL,
  UNIQUE (oauth_provider, oauth_subject)
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);

CREATE TABLE IF NOT EXISTS sessions (
  id              TEXT PRIMARY KEY,
  user_id         TEXT NOT NULL,
  token_hash      TEXT UNIQUE NOT NULL,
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
  user_id         TEXT,
  email           TEXT NOT NULL,
  event_type      TEXT NOT NULL,
  provider        TEXT,
  success         INTEGER NOT NULL,
  failure_reason  TEXT,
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
  token_hash      TEXT PRIMARY KEY,
  user_id         TEXT NOT NULL,
  created_at      INTEGER NOT NULL,
  expires_at      INTEGER NOT NULL,
  used_at         INTEGER,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_password_resets_user ON password_resets(user_id);

CREATE TABLE IF NOT EXISTS email_verifications (
  token_hash      TEXT PRIMARY KEY,
  user_id         TEXT NOT NULL,
  email           TEXT NOT NULL,
  created_at      INTEGER NOT NULL,
  expires_at      INTEGER NOT NULL,
  used_at         INTEGER,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_email_verifications_user ON email_verifications(user_id);

CREATE TABLE IF NOT EXISTS email_outbox (
  id              TEXT PRIMARY KEY,
  to_email        TEXT NOT NULL,
  template        TEXT NOT NULL,
  subject         TEXT NOT NULL,
  body            TEXT NOT NULL,
  metadata_json   TEXT,
  created_at      INTEGER NOT NULL,
  sent_at         INTEGER
);

CREATE INDEX IF NOT EXISTS idx_email_outbox_to ON email_outbox(to_email);

-- Vehicles
CREATE TABLE IF NOT EXISTS vehicles (
  id              TEXT PRIMARY KEY,
  user_id         TEXT NOT NULL,
  icon            TEXT NOT NULL DEFAULT '🚗',
  name            TEXT NOT NULL,
  brand           TEXT NOT NULL,
  model           TEXT NOT NULL,
  year            INTEGER NOT NULL,
  plate           TEXT,
  fuel            TEXT NOT NULL,
  tank_size_l     REAL NOT NULL,
  avg_consumption REAL NOT NULL,
  color           TEXT NOT NULL DEFAULT '#1f2937',
  created_at      INTEGER NOT NULL,
  updated_at      INTEGER NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_vehicles_user ON vehicles(user_id);

-- Refuels
CREATE TABLE IF NOT EXISTS refuels (
  id              TEXT PRIMARY KEY,
  user_id         TEXT NOT NULL,
  vehicle_id      TEXT,
  fuel_type       TEXT NOT NULL,
  liters          REAL NOT NULL,
  price_per_liter REAL NOT NULL,
  total_cost      REAL NOT NULL,
  station_name    TEXT,
  station_brand   TEXT,
  odometer_km     INTEGER,
  notes           TEXT,
  refueled_at     INTEGER NOT NULL,
  created_at      INTEGER NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_refuels_user ON refuels(user_id);
CREATE INDEX IF NOT EXISTS idx_refuels_when ON refuels(user_id, refueled_at DESC);
CREATE INDEX IF NOT EXISTS idx_refuels_vehicle ON refuels(vehicle_id);

-- Billing
CREATE TABLE IF NOT EXISTS subscriptions (
  id              TEXT PRIMARY KEY,
  user_id         TEXT NOT NULL,
  plan_id         TEXT NOT NULL,
  cycle           TEXT NOT NULL,
  status          TEXT NOT NULL,
  provider        TEXT NOT NULL,
  provider_sub_id TEXT,
  provider_customer_id TEXT,
  current_period_start INTEGER NOT NULL,
  current_period_end   INTEGER NOT NULL,
  cancelled_at    INTEGER,
  trial_ends_at   INTEGER,
  created_at      INTEGER NOT NULL,
  updated_at      INTEGER NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_subs_user ON subscriptions(user_id);
CREATE INDEX IF NOT EXISTS idx_subs_status ON subscriptions(status);

CREATE TABLE IF NOT EXISTS payments (
  id              TEXT PRIMARY KEY,
  user_id         TEXT NOT NULL,
  subscription_id TEXT,
  provider        TEXT NOT NULL,
  provider_pi_id  TEXT,
  amount_cents    INTEGER NOT NULL,
  currency        TEXT NOT NULL,
  status          TEXT NOT NULL,
  method          TEXT,
  last4           TEXT,
  description     TEXT,
  receipt_url     TEXT,
  failure_reason  TEXT,
  created_at      INTEGER NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (subscription_id) REFERENCES subscriptions(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_payments_user ON payments(user_id);
CREATE INDEX IF NOT EXISTS idx_payments_created ON payments(created_at DESC);

-- Notifications
CREATE TABLE IF NOT EXISTS price_alerts (
  id              TEXT PRIMARY KEY,
  user_id         TEXT NOT NULL,
  label           TEXT,
  fuel_type       TEXT NOT NULL,
  target_price    REAL NOT NULL,
  radius_km       REAL NOT NULL DEFAULT 5,
  postal          TEXT,
  channels_json   TEXT NOT NULL DEFAULT '["push"]',
  enabled         INTEGER NOT NULL DEFAULT 1,
  created_at      INTEGER NOT NULL,
  updated_at      INTEGER NOT NULL,
  last_fired_at   INTEGER,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_price_alerts_user ON price_alerts(user_id);

CREATE TABLE IF NOT EXISTS notification_settings (
  user_id              TEXT PRIMARY KEY,
  price_alert_enabled  INTEGER NOT NULL DEFAULT 1,
  weekly_report        INTEGER NOT NULL DEFAULT 1,
  savings_tips         INTEGER NOT NULL DEFAULT 1,
  nearby_deals         INTEGER NOT NULL DEFAULT 0,
  app_updates          INTEGER NOT NULL DEFAULT 0,
  channels_json        TEXT NOT NULL DEFAULT '{}',
  quiet_hours_enabled  INTEGER NOT NULL DEFAULT 0,
  quiet_hours_from     TEXT,
  quiet_hours_to       TEXT,
  updated_at           INTEGER NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS notifications (
  id              TEXT PRIMARY KEY,
  user_id         TEXT NOT NULL,
  type            TEXT NOT NULL,
  severity        TEXT NOT NULL DEFAULT 'info',
  title           TEXT NOT NULL,
  body            TEXT,
  action_url      TEXT,
  metadata_json   TEXT,
  read_at         INTEGER,
  created_at      INTEGER NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_unread ON notifications(user_id, read_at);

-- 2FA
CREATE TABLE IF NOT EXISTS twofa_enrollments (
  user_id     TEXT PRIMARY KEY,
  secret      TEXT NOT NULL,
  created_at  INTEGER NOT NULL,
  expires_at  INTEGER NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS mfa_challenges (
  token       TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL,
  created_at  INTEGER NOT NULL,
  expires_at  INTEGER NOT NULL,
  consumed_at INTEGER,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
