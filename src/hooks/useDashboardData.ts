import { useEffect, useState, useCallback } from 'react'
import { api } from '../api/client'

export interface Refuel {
  id: string
  vehicleId: string | null
  fuelType: string
  liters: number
  pricePerLiter: number
  totalCost: number
  stationName: string | null
  stationBrand: string | null
  odometerKm: number | null
  notes: string | null
  refueledAt: number
}

export interface DashboardStats {
  currentMonth:  { totalCost: number; totalLiters: number; refuelCount: number; avgPricePerLiter: number }
  previousMonth: { totalCost: number; totalLiters: number; refuelCount: number; avgPricePerLiter: number }
  co2EstimateKg: number
  fuelSplit:     Array<{ name: string; value: number }>
  weekly:        Array<{ weekStart: number; count: number }>
  priceHistory:  Array<{ day: string; price: number }>
  monthlyTotals: Array<{ month: string; cost: number; liters: number }>
}

export interface DashboardData {
  refuels: Refuel[]
  stats:   DashboardStats | null
  loading: boolean
  empty:   boolean
  refresh: () => Promise<void>
}

export function useDashboardData(): DashboardData {
  const [refuels, setRefuels] = useState<Refuel[]>([])
  const [stats, setStats]     = useState<DashboardStats | null>(null)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    try {
      const [refuelsRes, statsRes] = await Promise.all([
        api<{ refuels: Refuel[] }>('/api/refuels?limit=10').catch(() => ({ refuels: [] })),
        api<DashboardStats>('/api/refuels/stats').catch(() => null),
      ])
      setRefuels(refuelsRes.refuels)
      setStats(statsRes)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void refresh() }, [refresh])

  const empty = refuels.length === 0
  return { refuels, stats, loading, empty, refresh }
}
