import { motion } from 'framer-motion'
import { Fuel, TrendingDown, TrendingUp } from 'lucide-react'
import { Card } from '../../components/ui'

export function KPICard({ icon: Icon, label, value, sub, color, trend, trendValue }: {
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
