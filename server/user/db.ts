import { db } from '../db'

/**
 * Profile + vehicle storage. We extend the existing users table with
 * profile-only columns (nullable, additive — no destructive migration).
 */

const hasColumn = (table: string, col: string): boolean => {
  const rows = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>
  return rows.some(r => r.name === col)
}

// Additive profile columns — safe to run on every boot
if (!hasColumn('users', 'phone'))         db.exec(`ALTER TABLE users ADD COLUMN phone TEXT`)
if (!hasColumn('users', 'phone_verified'))db.exec(`ALTER TABLE users ADD COLUMN phone_verified INTEGER NOT NULL DEFAULT 0`)
if (!hasColumn('users', 'bio'))           db.exec(`ALTER TABLE users ADD COLUMN bio TEXT`)
if (!hasColumn('users', 'postal'))        db.exec(`ALTER TABLE users ADD COLUMN postal TEXT`)
if (!hasColumn('users', 'preferred_fuel'))db.exec(`ALTER TABLE users ADD COLUMN preferred_fuel TEXT`)
if (!hasColumn('users', 'locale'))        db.exec(`ALTER TABLE users ADD COLUMN locale TEXT`)
if (!hasColumn('users', 'currency'))      db.exec(`ALTER TABLE users ADD COLUMN currency TEXT`)
if (!hasColumn('users', 'unit'))          db.exec(`ALTER TABLE users ADD COLUMN unit TEXT`)
if (!hasColumn('users', 'theme'))         db.exec(`ALTER TABLE users ADD COLUMN theme TEXT`)
if (!hasColumn('users', 'accent'))        db.exec(`ALTER TABLE users ADD COLUMN accent TEXT`)

db.exec(`
  CREATE TABLE IF NOT EXISTS vehicles (
    id              TEXT PRIMARY KEY,
    user_id         TEXT NOT NULL,
    icon            TEXT NOT NULL DEFAULT '🚗',
    name            TEXT NOT NULL,
    brand           TEXT NOT NULL,
    model           TEXT NOT NULL,
    year            INTEGER NOT NULL,
    plate           TEXT,
    fuel            TEXT NOT NULL,           -- 'E10' | 'E5' | 'Diesel' | 'Super Plus' | 'Autogas' | 'Strom'
    tank_size_l     REAL NOT NULL,
    avg_consumption REAL NOT NULL,           -- L / 100 km (or kWh / 100 km for EVs)
    color           TEXT NOT NULL DEFAULT '#1f2937',
    created_at      INTEGER NOT NULL,
    updated_at      INTEGER NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_vehicles_user ON vehicles(user_id);
`)

export interface VehicleRow {
  id: string
  user_id: string
  icon: string
  name: string
  brand: string
  model: string
  year: number
  plate: string | null
  fuel: string
  tank_size_l: number
  avg_consumption: number
  color: string
  created_at: number
  updated_at: number
}
