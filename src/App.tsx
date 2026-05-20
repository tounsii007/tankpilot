import { Fuel } from 'lucide-react'

export default function App() {
  return (
    <main className="relative min-h-screen overflow-hidden">
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -top-40 -left-20 h-[40rem] w-[40rem] rounded-full bg-[radial-gradient(circle_at_center,oklch(0.65_0.24_252/0.35),transparent_60%)] blur-2xl animate-aurora" />
        <div className="absolute -bottom-40 -right-20 h-[36rem] w-[36rem] rounded-full bg-[radial-gradient(circle_at_center,oklch(0.68_0.27_340/0.30),transparent_60%)] blur-2xl animate-aurora" />
      </div>

      <section className="mx-auto flex max-w-6xl flex-col items-center px-6 pt-32 pb-24 text-center">
        <div className="glass mb-8 inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-medium uppercase tracking-[0.18em] text-[var(--text-secondary)]">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full rounded-full bg-[oklch(0.74_0.18_155)] opacity-75 animate-pulse-ring" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-[oklch(0.74_0.18_155)]" />
          </span>
          Iteration 1 · Foundation aktiv
        </div>

        <h1 className="text-balance text-5xl font-bold leading-[1.05] tracking-tight md:text-7xl">
          Tanke smarter mit <span className="gradient-text">TankPilot</span>
        </h1>
        <p className="mt-6 max-w-2xl text-pretty text-lg leading-relaxed text-[var(--text-secondary)] md:text-xl">
          Beste Preise. Smarte Routen. Transparente Kosten. Das Tank-Erlebnis der Zukunft — heute schon spürbar.
        </p>

        <div className="mt-12 inline-flex items-center gap-3 rounded-2xl border border-[var(--border-default)] glass px-5 py-3 text-sm text-[var(--text-secondary)]">
          <Fuel className="h-4 w-4 text-[oklch(0.82_0.16_200)]" />
          <span className="font-mono">Design-Tokens · Glassmorphism · OKLCH · Tailwind v4</span>
        </div>
      </section>
    </main>
  )
}
