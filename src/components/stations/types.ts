export type FuelType = 'e10' | 'e5' | 'diesel'

export type Brand = 'ARAL' | 'Shell' | 'BP' | 'Esso' | 'Jet' | 'Total' | 'Avia'

export interface Station {
  id: string
  name: string
  brand: Brand
  address: string
  city: string
  postalCode: string
  lat: number
  lng: number
  distance: number
  prices: { e5: number; e10: number; diesel: number }
  priceHistory: number[]            // last 24 h hourly for sparkline (in cents)
  priceChange: 'up' | 'down' | 'stable'
  priceTrendPct: number             // -2.3 means -2.3% over last 7 days
  isOpen: boolean
  openingHours: string
  rating: number
  reviewCount: number
  isFavorite: boolean
  amenities: string[]
  payments: ('Card' | 'Cash' | 'App' | 'NFC')[]
  lastUpdated: string
}

export const BRAND_COLORS: Record<Brand, string> = {
  ARAL:  '#004F9E',
  Shell: '#FBCE07',
  BP:    '#009B3A',
  Esso:  '#CC0033',
  Jet:   '#E30614',
  Total: '#D0021B',
  Avia:  '#E85B11',
}
