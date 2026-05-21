import { Crown, Sparkles, User } from 'lucide-react'
import type { PlanId } from '../../billing/plans'

interface PlanBadgeProps {
  plan: PlanId
  size?: 'sm' | 'md'
}

const CONFIG: Record<PlanId, { label: string; icon: typeof User; bg: string; fg: string; border: string }> = {
  free: {
    label: 'Free',
    icon:  User,
    bg:    'oklch(0.21 0.030 254 / 0.6)',
    fg:    'oklch(0.78 0.012 250)',
    border:'oklch(1 0 0 / 0.1)',
  },
  plus: {
    label: 'Plus',
    icon:  Sparkles,
    bg:    'linear-gradient(135deg, oklch(0.55 0.24 252) 0%, oklch(0.65 0.24 252) 100%)',
    fg:    'white',
    border:'oklch(0.65 0.24 252 / 0.5)',
  },
  pro: {
    label: 'Pro',
    icon:  Crown,
    bg:    'linear-gradient(135deg, oklch(0.65 0.24 252) 0%, oklch(0.68 0.27 340) 100%)',
    fg:    'white',
    border:'oklch(0.68 0.27 340 / 0.5)',
  },
}

export function PlanBadge({ plan, size = 'md' }: PlanBadgeProps) {
  const c = CONFIG[plan]
  const Icon = c.icon
  const px = size === 'sm' ? 'px-1.5 py-0.5 text-[10px] gap-1' : 'px-2 py-0.5 text-xs gap-1.5'
  const iconSize = size === 'sm' ? 'h-2.5 w-2.5' : 'h-3 w-3'

  return (
    <span
      className={`inline-flex items-center rounded-md border font-semibold uppercase tracking-wider ${px}`}
      style={{ background: c.bg, color: c.fg, borderColor: c.border }}
    >
      <Icon className={iconSize} />
      {c.label}
    </span>
  )
}
