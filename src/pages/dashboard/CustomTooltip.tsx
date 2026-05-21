export const CustomTooltip = ({ active, payload, label }: { active?: boolean; payload?: { color: string; name: string; value: number }[]; label?: string }) => {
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
