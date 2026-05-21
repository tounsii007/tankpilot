import { db } from '../db'

db.exec(`
  CREATE TABLE IF NOT EXISTS refuels (
    id              TEXT PRIMARY KEY,
    user_id         TEXT NOT NULL,
    vehicle_id      TEXT,                           -- NULL if vehicle was deleted
    fuel_type       TEXT NOT NULL,                  -- 'E10' | 'E5' | 'Diesel' | …
    liters          REAL NOT NULL,
    price_per_liter REAL NOT NULL,                  -- in €
    total_cost      REAL NOT NULL,                  -- in € (computed = liters * ppl)
    station_name    TEXT,
    station_brand   TEXT,
    odometer_km     INTEGER,                        -- optional
    notes           TEXT,
    refueled_at     INTEGER NOT NULL,               -- when the refuel happened (user-entered)
    created_at      INTEGER NOT NULL,               -- when the record was inserted
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE SET NULL
  );

  CREATE INDEX IF NOT EXISTS idx_refuels_user ON refuels(user_id);
  CREATE INDEX IF NOT EXISTS idx_refuels_when ON refuels(user_id, refueled_at DESC);
  CREATE INDEX IF NOT EXISTS idx_refuels_vehicle ON refuels(vehicle_id);
`)

export interface RefuelRow {
  id: string
  user_id: string
  vehicle_id: string | null
  fuel_type: string
  liters: number
  price_per_liter: number
  total_cost: number
  station_name: string | null
  station_brand: string | null
  odometer_km: number | null
  notes: string | null
  refueled_at: number
  created_at: number
}
