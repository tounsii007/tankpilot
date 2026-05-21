/* mock data — replace with /api/refuels/stats etc. when ready */

export const MONTHLY_COST = [
  { month: 'Nov', cost: 148, liters: 82, avg: 1.80 },
  { month: 'Dez', cost: 162, liters: 90, avg: 1.80 },
  { month: 'Jan', cost: 139, liters: 78, avg: 1.78 },
  { month: 'Feb', cost: 121, liters: 68, avg: 1.78 },
  { month: 'Mär', cost: 155, liters: 87, avg: 1.78 },
  { month: 'Apr', cost: 133, liters: 74, avg: 1.80 },
  { month: 'Mai', cost: 127, liters: 71, avg: 1.79 },
]

export const PRICE_HISTORY = Array.from({ length: 30 }, (_, i) => ({
  day: `${i + 1}.`,
  price: 1.74 + Math.sin(i * 0.35) * 0.06 + (Math.random() - 0.5) * 0.02,
  avg: 1.80,
}))

export const WEEKLY_FILL = [
  { week: 'KW 18', fills: 2, liters: 45 },
  { week: 'KW 19', fills: 1, liters: 23 },
  { week: 'KW 20', fills: 3, liters: 68 },
  { week: 'KW 21', fills: 2, liters: 44 },
  { week: 'KW 22', fills: 1, liters: 21 },
]

export const FUEL_SPLIT = [
  { name: 'E10', value: 68, color: 'oklch(0.65_0.24_252)' },
  { name: 'E5',  value: 22, color: 'oklch(0.82_0.16_200)' },
  { name: 'Diesel', value: 10, color: 'oklch(0.68_0.27_340)' },
]

export const RECENT = [
  { id: 1, station: 'ARAL Hauptstraße',    type: 'E10', liters: 42.3, cost: 75.63,  date: 'Heute, 08:24',      savings: 1.82, icon: '⛽' },
  { id: 2, station: 'Jet Budget Station',  type: 'E10', liters: 38.1, cost: 67.49,  date: 'Gestern, 17:45',   savings: 2.34, icon: '⛽' },
  { id: 3, station: 'Shell V-Power',       type: 'E5',  liters: 22.0, cost: 40.68,  date: '18. Mai, 11:10',   savings: 0.44, icon: '⛽' },
  { id: 4, station: 'TotalEnergies',       type: 'E10', liters: 45.0, cost: 81.45,  date: '15. Mai, 09:30',   savings: 2.70, icon: '⛽' },
  { id: 5, station: 'BP Connect City',     type: 'Diesel', liters: 55.5, cost: 95.97, date: '10. Mai, 14:20', savings: 1.11, icon: '⛽' },
]

export const VEHICLES = [
  { id: 'v1', name: 'VW Golf 8', plate: 'M-TP 2024', fuel: 'E10', consumption: '6.2L/100km', icon: '🚗', color: 'oklch(0.65_0.24_252)' },
  { id: 'v2', name: 'BMW 520d',  plate: 'M-BM 520',  fuel: 'Diesel', consumption: '5.8L/100km', icon: '🚙', color: 'oklch(0.68_0.27_340)' },
]
