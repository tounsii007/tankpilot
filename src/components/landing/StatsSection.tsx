import { useRef, useEffect } from 'react'
import { motion, useInView, useMotionValue, useSpring, useTransform } from 'framer-motion'
import { useT } from '../../i18n/LocaleContext'

function AnimatedNumber({ target, color }: { target: number; color: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const inView = useInView(ref, { once: true, margin: '-80px' })
  const mv = useMotionValue(0)
  const spring = useSpring(mv, { stiffness: 60, damping: 20, mass: 1 })
  const display = useTransform(spring, (v) =>
    v >= 1000 ? `${Math.round(v / 1000).toLocaleString('de')}k` : Math.round(v).toLocaleString('de')
  )

  useEffect(() => { if (inView) mv.set(target) }, [inView, mv, target])

  return (
    <motion.span ref={ref} style={{ color }} className="tabular-nums">
      {display}
    </motion.span>
  )
}

export default function StatsSection() {
  const ref = useRef(null)
  const inView = useInView(ref, { once: true, margin: '-60px' })
  const t = useT()

  const STATS = [
    { value: 180000, label: t('stats.stations'),     suffix: '+', color: 'oklch(0.82_0.16_200)' },
    { value: 12,     label: t('stats.avgSavings'),   suffix: '%', color: 'oklch(0.74_0.18_155)' },
    { value: 250000, label: t('stats.activeUsers'),  suffix: '+', color: 'oklch(0.65_0.24_252)' },
    { value: 98,     label: t('stats.satisfaction'), suffix: '%', color: 'oklch(0.68_0.27_340)' },
  ]

  return (
    <section ref={ref} className="relative py-24">
      <div className="pointer-events-none absolute inset-y-0 left-0 right-0 -z-10 bg-[var(--bg-elev-1)] opacity-50" />

      <div className="mx-auto max-w-7xl px-5 md:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
          className="mb-14 text-center"
        >
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[oklch(0.82_0.16_200)] mb-3">{t('stats.eyebrow')}</p>
          <h2 className="text-3xl font-bold tracking-tight text-[var(--text-primary)] md:text-4xl">
            {t('stats.title')}
          </h2>
        </motion.div>

        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-[var(--border-subtle)] md:grid-cols-4">
          {STATS.map((s, i) => (
            <motion.div
              key={s.label}
              initial={{ opacity: 0, y: 16 }}
              animate={inView ? { opacity: 1, y: 0 } : {}}
              transition={{ delay: i * 0.08, duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
              className="relative flex flex-col items-center bg-[var(--bg-elev-1)] px-6 py-10 text-center"
            >
              <p className="text-[clamp(2.4rem,5vw,3.4rem)] font-extrabold leading-none tracking-tight">
                <AnimatedNumber target={s.value} color={s.color} />
                <span style={{ color: s.color }}>{s.suffix}</span>
              </p>
              <p className="mt-2.5 text-sm leading-snug text-[var(--text-tertiary)]">{s.label}</p>
              <div className="absolute bottom-0 inset-x-0 h-0.5 rounded-full" style={{ background: `${s.color}` }} />
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
}
