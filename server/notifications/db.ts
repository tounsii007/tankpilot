import { db } from '../db'

db.exec(`
  -- User-defined price alerts that fire when a station drops below target
  CREATE TABLE IF NOT EXISTS price_alerts (
    id              TEXT PRIMARY KEY,
    user_id         TEXT NOT NULL,
    label           TEXT,                          -- optional name e.g. "Pendel-Route"
    fuel_type       TEXT NOT NULL,                 -- 'E10' | 'E5' | 'Diesel' | …
    target_price    REAL NOT NULL,                 -- € / L threshold
    radius_km       REAL NOT NULL DEFAULT 5,       -- search radius
    postal          TEXT,                          -- optional postcode (otherwise uses profile postal)
    channels_json   TEXT NOT NULL DEFAULT '["push"]',  -- ["push","email","sms"]
    enabled         INTEGER NOT NULL DEFAULT 1,
    created_at      INTEGER NOT NULL,
    updated_at      INTEGER NOT NULL,
    last_fired_at   INTEGER,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_price_alerts_user ON price_alerts(user_id);

  -- User notification preferences (the toggles in Settings → Notifications)
  CREATE TABLE IF NOT EXISTS notification_settings (
    user_id              TEXT PRIMARY KEY,
    price_alert_enabled  INTEGER NOT NULL DEFAULT 1,
    weekly_report        INTEGER NOT NULL DEFAULT 1,
    savings_tips         INTEGER NOT NULL DEFAULT 1,
    nearby_deals         INTEGER NOT NULL DEFAULT 0,
    app_updates          INTEGER NOT NULL DEFAULT 0,
    channels_json        TEXT NOT NULL DEFAULT '{}',  -- per-channel detail
    quiet_hours_enabled  INTEGER NOT NULL DEFAULT 0,
    quiet_hours_from     TEXT,                    -- 'HH:MM'
    quiet_hours_to       TEXT,
    updated_at           INTEGER NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  -- In-app notification feed
  CREATE TABLE IF NOT EXISTS notifications (
    id              TEXT PRIMARY KEY,
    user_id         TEXT NOT NULL,
    type            TEXT NOT NULL,                 -- 'price_alert' | 'system' | 'tip' | 'subscription'
    severity        TEXT NOT NULL DEFAULT 'info',  -- 'info' | 'success' | 'warning' | 'danger'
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
`)

export interface PriceAlertRow {
  id: string
  user_id: string
  label: string | null
  fuel_type: string
  target_price: number
  radius_km: number
  postal: string | null
  channels_json: string
  enabled: number
  created_at: number
  updated_at: number
  last_fired_at: number | null
}

export interface NotificationRow {
  id: string
  user_id: string
  type: string
  severity: 'info' | 'success' | 'warning' | 'danger'
  title: string
  body: string | null
  action_url: string | null
  metadata_json: string | null
  read_at: number | null
  created_at: number
}
