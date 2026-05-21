export function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elev-2)] px-4 py-3">
      <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--text-tertiary)]">
        <span className="[&_svg]:h-3 [&_svg]:w-3">{icon}</span>
        {label}
      </p>
      <p className="mt-1 text-sm font-bold tabular-nums text-[var(--text-primary)]">{value}</p>
    </div>
  )
}
