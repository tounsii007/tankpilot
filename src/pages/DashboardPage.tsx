import { useState, useMemo } from 'react'
import { motion } from 'framer-motion'
import {
  AreaChart, Area, BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
} from 'recharts'
import {
  Fuel, TrendingDown, TrendingUp, Euro, Leaf, MapPin,
  Bell, Download, RefreshCw, ChevronRight, Star, Calendar,
  Zap, Target, Plus,
} from 'lucide-react'
import {
  Card, CardHeader, CardTitle, CardContent, Badge, Button, useToast,
} from '../components/ui'
import { useT } from '../i18n/LocaleContext'
import { useDashboardData } from '../hooks/useDashboardData'
import { AddRefuelModal } from '../components/dashboard/AddRefuelModal'

/* ─── Mock data ──────────────────────────────────────────────────────────── */
const MONTHLY_COST = [
  { month: 'Nov', cost: 148, liters: 82, avg: 1.80 },
  { month: 'Dez', cost: 162, liters: 90, avg: 1.80 },
  { month: 'Jan', cost: 139, liters: 78, avg: 1.78 },
  { month: 'Feb', cost: 121, liters: 68, avg: 1.78 },
  { month: 'Mär', cost: 155, liters: 87, avg: 1.78 },
  { month: 'Apr', cost: 133, liters: 74, avg: 1.80 },
  { month: 'Mai', cost: 127, liters: 71, avg: 1.79 },
]

const PRICE_HISTORY = Array.from({ length: 30 }, (_, i) => ({
  day: `${i + 1}.`,
  price: 1.74 + Math.sin(i * 0.35) * 0.06 + (Math.random() - 0.5) * 0.02,
  avg: 1.80,
}))

const WEEKLY_FILL = [
  { week: 'KW 18', fills: 2, liters: 45 },
  { week: 'KW 19', fills: 1, liters: 23 },
  { week: 'KW 20', fills: 3, liters: 68 },
  { week: 'KW 21', fills: 2, liters: 44 },
  { week: 'KW 22', fills: 1, liters: 21 },
]

const FUEL_SPLIT = [
  { name: 'E10', value: 68, color: 'oklch(0.65_0.24_252)' },
  { name: 'E5',  value: 22, color: 'oklch(0.82_0.16_200)' },
  { name: 'Diesel', value: 10, color: 'oklch(0.68_0.27_340)' },
]

const RECENT = [
  { id: 1, station: 'ARAL Hauptstraße',    type: 'E10', liters: 42.3, cost: 75.63,  date: 'Heute, 08:24',      savings: 1.82, icon: '⛽' },
  { id: 2, station: 'Jet Budget Station',  type: 'E10', liters: 38.1, cost: 67.49,  date: 'Gestern, 17:45',   savings: 2.34, icon: '⛽' },
  { id: 3, station: 'Shell V-Power',       type: 'E5',  liters: 22.0, cost: 40.68,  date: '18. Mai, 11:10',   savings: 0.44, icon: '⛽' },
  { id: 4, station: 'TotalEnergies',       type: 'E10', liters: 45.0, cost: 81.45,  date: '15. Mai, 09:30',   savings: 2.70, icon: '⛽' },
  { id: 5, station: 'BP Connect City',     type: 'Diesel', liters: 55.5, cost: 95.97, date: '10. Mai, 14:20', savings: 1.11, icon: '⛽' },
]

const VEHICLES = [
  { id: 'v1', name: 'VW Golf 8', plate: 'M-TP 2024', fuel: 'E10', consumption: '6.2L/100km', icon: '🚗', color: 'oklch(0.65_0.24_252)' },
  { id: 'v2', name: 'BMW 520d',  plate: 'M-BM 520',  fuel: 'Diesel', consumption: '5.8L/100km', icon: '🚙', color: 'oklch(0.68_0.27_340)' },
]

function getWeekNum(d: Date): number {
  const onejan = new Date(d.getFullYear(), 0, 1)
  return Math.ceil((((d.getTime() - onejan.getTime()) / 86400000) + onejan.getDay() + 1) / 7)
}

/* ─── Sub-components ─────────────────────────────────────────────────────── */
function KPICard({ icon: Icon, label, value, sub, color, trend, trendValue }: {
  icon: typeof Fuel; label: string; value: string; sub: string
  color: string; trend?: 'up' | 'down' | 'neutral'; trendValue?: string
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
    >
      <Card className="relative overflow-hidden group hover:border-[var(--border-strong)] transition-all">
        <div
          className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full opacity-10 blur-2xl transition-opacity duration-300 group-hover:opacity-20"
          style={{ background: color }}
        />
        <div className="flex items-start justify-between">
          <div
            className="flex h-9 w-9 items-center justify-center rounded-xl"
            style={{ background: `${color}20`, border: `1px solid ${color}40` }}
          >
            <Icon className="h-4 w-4" style={{ color }} />
          </div>
          {trend && trendValue && (
            <span className={`flex items-center gap-0.5 text-xs font-medium ${
              trend === 'down' ? 'text-[oklch(0.74_0.18_155)]' : trend === 'up' ? 'text-[oklch(0.65_0.24_25)]' : 'text-[var(--text-tertiary)]'
            }`}>
              {trend === 'down' ? <TrendingDown className="h-3 w-3" /> : trend === 'up' ? <TrendingUp className="h-3 w-3" /> : null}
              {trendValue}
            </span>
          )}
        </div>
        <div className="mt-3">
          <p className="text-2xl font-bold tabular-nums text-[var(--text-primary)]">{value}</p>
          <p className="mt-0.5 text-xs text-[var(--text-tertiary)]">{label}</p>
          <p className="mt-0.5 text-[10px] text-[var(--text-disabled)]">{sub}</p>
        </div>
      </Card>
    </motion.div>
  )
}

const CustomTooltip = ({ active, payload, label }: { active?: boolean; payload?: { color: string; name: string; value: number }[]; label?: string }) => {
  if (!active || !payload?.length) return null
  return (
    <div className="glass-strong rounded-xl px-3 py-2.5 shadow-lg text-xs">
      <p className="mb-1.5 font-semibold text-[var(--text-secondary)]">{label}</p>
      {payload.map((p) => (
        <p key={p.name} className="flex items-center gap-2 text-[var(--text-primary)]">
          <span className="h-2 w-2 rounded-full shrink-0" style={{ background: p.color }} />
          <span className="text-[var(--text-tertiary)]">{p.name}:</span>
          <span className="font-semibold">{typeof p.value === 'number' && p.value > 10 ? `${p.value} €` : `${p.value.toFixed(3)} €/L`}</span>
        </p>
      ))}
    </div>
  )
}

/* ─── Page ───────────────────────────────────────────────────────────────── */
export default function DashboardPage() {
  const [activeVehicle, setActiveVehicle] = useState('v1')
  const [addOpen, setAddOpen] = useState(false)
  const toast = useToast()
  const t = useT()
  const { stats, refuels, loading, empty, refresh } = useDashboardData()

  // Merge real data with mocks: use real stats when the user has logged refuels;
  // otherwise the showcase mock data keeps the dashboard visually alive
  const monthlyData = useMemo(
    () => (stats && !empty ? stats.monthlyTotals.map(m => ({ month: m.month, cost: m.cost, liters: m.liters, avg: m.cost / Math.max(0.01, m.liters) })) : MONTHLY_COST),
    [stats, empty]
  )
  const fuelSplitData = useMemo(() => {
    if (!stats || empty) return FUEL_SPLIT
    const palette = ['oklch(0.65_0.24_252)', 'oklch(0.82_0.16_200)', 'oklch(0.68_0.27_340)', 'oklch(0.74_0.18_155)']
    return stats.fuelSplit.map((f, i) => ({ name: f.name, value: Math.round(f.value), color: palette[i % palette.length] }))
  }, [stats, empty])
  const priceHistoryData = useMemo(
    () => (stats && !empty && stats.priceHistory.length > 0
      ? stats.priceHistory.map(p => ({ day: new Date(p.day).getDate().toString(), price: p.price, avg: 1.80 }))
      : PRICE_HISTORY),
    [stats, empty]
  )
  const weeklyData = useMemo(
    () => (stats && !empty
      ? stats.weekly.map((w, i) => ({ week: `KW ${getWeekNum(new Date(w.weekStart))}`, fills: w.count, liters: 0 + i }))
      : WEEKLY_FILL),
    [stats, empty]
  )
  const recentList = useMemo(
    () => (!empty ? refuels.map(r => ({
      id: r.id,
      station: r.stationName ?? 'Unbekannte Tankstelle',
      type: r.fuelType,
      liters: r.liters,
      cost: r.totalCost,
      date: new Date(r.refueledAt).toLocaleString('de-DE', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }),
      savings: 0,
      icon: '⛽',
    })) : RECENT),
    [refuels, empty]
  )

  // KPI values: use real current-month numbers when available
  const kpiMonthlyCost  = stats && !empty ? `${stats.currentMonth.totalCost.toFixed(0).replace('.', ',')} €` : '127 €'
  const kpiLiters       = stats && !empty ? `${stats.currentMonth.totalLiters.toFixed(0)} L` : '71 L'
  const kpiAvgPrice     = stats && !empty && stats.currentMonth.avgPricePerLiter > 0 ? `${stats.currentMonth.avgPricePerLiter.toFixed(3).replace('.', ',')} €` : '1,789 €'
  const kpiCo2          = stats && !empty ? `${stats.co2EstimateKg.toFixed(1).replace('.', ',')} kg` : '3,4 kg'
  const kpiRefuelCount  = stats && !empty ? stats.currentMonth.refuelCount : 2

  // Trend vs previous month
  const trendVsPrev = (() => {
    if (!stats || empty) return { down: true, value: '−4.5%' }
    const a = stats.currentMonth.totalCost, b = stats.previousMonth.totalCost
    if (b === 0) return { down: a === 0, value: '–' }
    const pct = ((a - b) / b) * 100
    return { down: pct <= 0, value: `${pct > 0 ? '+' : ''}${pct.toFixed(1)}%` }
  })()

  return (
    <main className="min-h-screen pt-20">
      <div className="mx-auto max-w-7xl px-5 py-6 md:px-8">
        {/* Header row */}
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-[var(--text-primary)]">{t('dashboard.title')}</h1>
            <p className="mt-0.5 text-sm text-[var(--text-tertiary)]">
              {t('dashboard.subtitle')} · {new Date().toLocaleDateString('de-DE', { month: 'long', year: 'numeric' })}
              {empty && !loading && <span className="ml-2 text-[oklch(0.82_0.17_80)]">· Demo-Daten (noch keine Tankvorgänge)</span>}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="primary" size="sm" icon={<Plus />} onClick={() => setAddOpen(true)}>
              Tankvorgang
            </Button>
            <Button variant="ghost" size="sm" icon={<Bell />} onClick={() => toast.info(t('toast.noNewAlerts'))} />
            <Button variant="ghost" size="sm" icon={<Download />} onClick={() => toast.success(t('toast.csvExport'), t('toast.csvExportBody'))} />
            <Button variant="secondary" size="sm" icon={<RefreshCw className={loading ? 'animate-spin' : ''} />} onClick={() => { void refresh(); toast.info(t('dashboard.refresh')) }}>
              {t('dashboard.refresh')}
            </Button>
          </div>
        </div>

        {/* Vehicle selector */}
        <div className="mb-6 flex items-center gap-3">
          {VEHICLES.map(v => (
            <button
              key={v.id}
              onClick={() => setActiveVehicle(v.id)}
              className={`flex items-center gap-2.5 rounded-xl px-3.5 py-2 text-sm transition-all duration-200 ${
                activeVehicle === v.id
                  ? 'glass border-[oklch(0.65_0.24_252/0.4)] shadow-[0_0_0_2px_oklch(0.65_0.24_252/0.15)]'
                  : 'glass hover:border-[var(--border-default)]'
              }`}
            >
              <span>{v.icon}</span>
              <div className="text-left">
                <p className="font-medium text-[var(--text-primary)] leading-none">{v.name}</p>
                <p className="mt-0.5 text-[10px] text-[var(--text-tertiary)]">{v.plate}</p>
              </div>
              <Badge variant="brand" size="sm">{v.fuel}</Badge>
            </button>
          ))}
          <button className="flex h-9 w-9 items-center justify-center rounded-xl glass text-[var(--text-tertiary)] hover:text-[var(--text-primary)] transition-colors text-lg">
            +
          </button>
        </div>

        {/* KPI row */}
        <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
          <KPICard
            icon={Euro}
            label={t('dashboard.monthlyCost')}
            value={kpiMonthlyCost}
            sub={stats && !empty ? `${stats.previousMonth.totalCost.toFixed(0)} € im Vormonat` : 'vs. 133 € · April'}
            color="oklch(0.65_0.24_252)"
            trend={trendVsPrev.down ? 'down' : 'up'}
            trendValue={trendVsPrev.value}
          />
          <KPICard
            icon={Fuel}
            label={t('dashboard.refueled')}
            value={kpiLiters}
            sub={t('dashboard.refuels', { n: kpiRefuelCount })}
            color="oklch(0.82_0.16_200)"
            trend="neutral"
          />
          <KPICard
            icon={TrendingDown}
            label={t('dashboard.avgPrice')}
            value={kpiAvgPrice}
            sub="diese Periode"
            color="oklch(0.74_0.18_155)"
            trend="neutral"
          />
          <KPICard
            icon={Leaf}
            label={t('dashboard.co2Saved')}
            value={kpiCo2}
            sub="CO₂ Ausstoß"
            color="oklch(0.74_0.18_155)"
            trend="neutral"
          />
        </div>

        {/* Main charts */}
        <div className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
          {/* Cost area chart — 2/3 */}
          <Card className="lg:col-span-2" padding="md">
            <CardHeader>
              <CardTitle>{t('dashboard.chartCosts')}</CardTitle>
              <Badge variant="success" dot>Live</Badge>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={220}>
                <AreaChart data={monthlyData} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gradCost" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%"  stopColor="oklch(0.65_0.24_252)" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="oklch(0.65_0.24_252)" stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="gradLiters" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%"  stopColor="oklch(0.82_0.16_200)" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="oklch(0.82_0.16_200)" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="oklch(1 0 0 / 0.05)" />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: 'oklch(0.55 0.024 250)' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: 'oklch(0.55 0.024 250)' }} axisLine={false} tickLine={false} />
                  <Tooltip content={<CustomTooltip />} />
                  <Area type="monotone" dataKey="cost"   name="Kosten (€)" stroke="oklch(0.65_0.24_252)" strokeWidth={2} fill="url(#gradCost)" dot={false} activeDot={{ r: 4, fill: 'oklch(0.65_0.24_252)' }} />
                  <Area type="monotone" dataKey="liters" name="Liter"       stroke="oklch(0.82_0.16_200)" strokeWidth={2} fill="url(#gradLiters)" dot={false} activeDot={{ r: 4, fill: 'oklch(0.82_0.16_200)' }} />
                </AreaChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          {/* Fuel split pie — 1/3 */}
          <Card padding="md">
            <CardHeader>
              <CardTitle>{t('dashboard.chartFuelSplit')}</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={160}>
                <PieChart>
                  <Pie data={fuelSplitData} cx="50%" cy="50%" innerRadius={48} outerRadius={70} paddingAngle={3} dataKey="value">
                    {fuelSplitData.map((entry, i) => (
                      <Cell key={i} fill={entry.color} stroke="transparent" />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v: number) => `${v}%`} contentStyle={{ background: 'var(--bg-elev-2)', border: 'var(--border-default)', borderRadius: 12, fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
              <div className="mt-3 flex flex-col gap-1.5">
                {fuelSplitData.map(f => (
                  <div key={f.name} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full shrink-0" style={{ background: f.color }} />
                      <span className="text-[var(--text-secondary)]">{f.name}</span>
                    </div>
                    <span className="font-semibold text-[var(--text-primary)] tabular-nums">{f.value}%</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Price history + bar chart */}
        <div className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* 30-day price line */}
          <Card padding="md">
            <CardHeader>
              <CardTitle>{t('dashboard.chartPriceHistory')}</CardTitle>
              <span className="text-xs text-[var(--text-tertiary)]">München</span>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={180}>
                <LineChart data={priceHistoryData} margin={{ top: 4, right: 4, left: -28, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="oklch(1 0 0 / 0.05)" />
                  <XAxis dataKey="day" tick={{ fontSize: 10, fill: 'oklch(0.55 0.024 250)' }} axisLine={false} tickLine={false} interval={4} />
                  <YAxis tick={{ fontSize: 10, fill: 'oklch(0.55 0.024 250)' }} axisLine={false} tickLine={false} domain={['auto', 'auto']} tickFormatter={v => v.toFixed(2)} />
                  <Tooltip formatter={(v: number) => `${v.toFixed(3)} €/L`} contentStyle={{ background: 'var(--bg-elev-2)', border: 'var(--border-default)', borderRadius: 12, fontSize: 12 }} />
                  <Line type="monotone" dataKey="price" name="Mein Preis" stroke="oklch(0.65_0.24_252)" strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
                  <Line type="monotone" dataKey="avg"   name="Ø Region"  stroke="oklch(0.65_0.24_25)"  strokeWidth={1.5} strokeDasharray="5 3" dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          {/* Weekly fills bar */}
          <Card padding="md">
            <CardHeader>
              <CardTitle>{t('dashboard.chartWeekly')}</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={180}>
                <BarChart data={weeklyData} margin={{ top: 4, right: 4, left: -28, bottom: 0 }} barSize={28}>
                  <CartesianGrid strokeDasharray="3 3" stroke="oklch(1 0 0 / 0.05)" vertical={false} />
                  <XAxis dataKey="week" tick={{ fontSize: 11, fill: 'oklch(0.55 0.024 250)' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: 'oklch(0.55 0.024 250)' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ background: 'var(--bg-elev-2)', border: 'var(--border-default)', borderRadius: 12, fontSize: 12 }} />
                  <Bar dataKey="liters" name="Liter" radius={[6, 6, 0, 0]} fill="oklch(0.65_0.24_252)" opacity={0.85} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>

        {/* Recent activity + quick actions */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {/* Recent fills — 2/3 */}
          <div className="lg:col-span-2">
            <Card padding="none">
              <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
                <CardTitle>{t('dashboard.recent')}</CardTitle>
                <Button variant="ghost" size="xs" iconRight={<ChevronRight />}>{t('dashboard.viewAll')}</Button>
              </div>
              <div className="divide-y divide-[var(--border-subtle)]">
                {recentList.map((r, i) => (
                  <motion.div
                    key={r.id}
                    initial={{ opacity: 0, x: -12 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.05, duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                    className="flex items-center gap-3 px-5 py-3.5 hover:bg-[var(--border-subtle)] transition-colors"
                  >
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--bg-elev-3)] text-lg shrink-0">
                      {r.icon}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="truncate text-sm font-medium text-[var(--text-primary)]">{r.station}</p>
                      <p className="text-xs text-[var(--text-tertiary)]">{r.date} · {r.liters} L · {r.type}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-sm font-semibold text-[var(--text-primary)] tabular-nums">{r.cost.toFixed(2)} €</p>
                      <p className="text-xs text-[oklch(0.74_0.18_155)]">−{r.savings.toFixed(2)} € gespart</p>
                    </div>
                  </motion.div>
                ))}
              </div>
            </Card>
          </div>

          {/* Quick actions — 1/3 */}
          <div className="flex flex-col gap-3">
            <Card padding="md">
              <CardTitle>{t('dashboard.quickActions')}</CardTitle>
              <CardContent>
                <div className="flex flex-col gap-2">
                  {[
                    { icon: MapPin, label: 'Günstigste Tankstelle', color: 'oklch(0.82_0.16_200)' },
                    { icon: Bell, label: 'Preisalarm setzen', color: 'oklch(0.68_0.27_340)' },
                    { icon: Target, label: 'Monatsziel setzen', color: 'oklch(0.65_0.24_252)' },
                    { icon: Calendar, label: 'Wartungskalender', color: 'oklch(0.82_0.17_80)' },
                    { icon: Zap, label: 'Effizienz-Tipp', color: 'oklch(0.74_0.18_155)' },
                  ].map(({ icon: Icon, label, color }) => (
                    <button
                      key={label}
                      className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--border-subtle)] hover:text-[var(--text-primary)] transition-all group"
                    >
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg" style={{ background: `${color}15` }}>
                        <Icon className="h-3.5 w-3.5" style={{ color }} />
                      </span>
                      {label}
                      <ChevronRight className="ml-auto h-3.5 w-3.5 opacity-0 transition-opacity group-hover:opacity-100" />
                    </button>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Saving streak */}
            <Card padding="md" className="bg-gradient-to-br from-[oklch(0.55_0.24_252/0.15)] to-[oklch(0.65_0.24_295/0.1)]">
              <div className="flex items-center gap-2 mb-2">
                <Star className="h-4 w-4 fill-[oklch(0.82_0.17_80)] text-[oklch(0.82_0.17_80)]" />
                <CardTitle>{t('dashboard.streak')}</CardTitle>
              </div>
              <p className="text-3xl font-extrabold gradient-text">{t('dashboard.streakWeeks', { n: 7 })}</p>
              <p className="mt-1 text-xs text-[var(--text-tertiary)]">{t('dashboard.streakDesc')}</p>
              <div className="mt-3 flex gap-1">
                {Array.from({ length: 10 }, (_, i) => (
                  <div key={i} className={`h-1.5 flex-1 rounded-full ${i < 7 ? 'bg-[oklch(0.65_0.24_252)]' : 'bg-[var(--bg-elev-3)]'}`} />
                ))}
              </div>
            </Card>
          </div>
        </div>
      </div>
      <AddRefuelModal open={addOpen} onClose={() => setAddOpen(false)} onCreated={refresh} />
    </main>
  )
}
