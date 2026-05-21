import { useRef } from 'react'
import { motion, useInView } from 'framer-motion'
import { MapPin, TrendingDown, Bell, BarChart3, Navigation, RefreshCw } from 'lucide-react'
import { useT } from '../../i18n/LocaleContext'

export default function FeaturesSection() {
  const ref = useRef(null)
  const inView = useInView(ref, { once: true, margin: '-60px' })
  const t = useT()

  const FEATURES = [
    { icon: MapPin,      title: t('features.realtime.title'),  desc: t('features.realtime.desc'),  color: 'oklch(0.82_0.16_200)', glow: 'oklch(0.82_0.16_200/0.2)' },
    { icon: Navigation,  title: t('features.route.title'),     desc: t('features.route.desc'),     color: 'oklch(0.65_0.24_252)', glow: 'oklch(0.65_0.24_252/0.2)' },
    { icon: Bell,        title: t('features.alert.title'),     desc: t('features.alert.desc'),     color: 'oklch(0.68_0.27_340)', glow: 'oklch(0.68_0.27_340/0.2)' },
    { icon: BarChart3,   title: t('features.dashboard.title'), desc: t('features.dashboard.desc'), color: 'oklch(0.74_0.18_155)', glow: 'oklch(0.74_0.18_155/0.2)' },
    { icon: TrendingDown,title: t('features.predict.title'),   desc: t('features.predict.desc'),   color: 'oklch(0.82_0.17_80)',  glow: 'oklch(0.82_0.17_80/0.2)' },
    { icon: RefreshCw,   title: t('features.multi.title'),     desc: t('features.multi.desc'),     color: 'oklch(0.70_0.18_230)', glow: 'oklch(0.70_0.18_230/0.2)' },
  ]

  return (
    <section ref={ref} className="py-24">
      <div className="mx-auto max-w-7xl px-5 md:px-8">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
          className="mb-16 max-w-2xl"
        >
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[oklch(0.65_0.24_252)] mb-3">{t('features.eyebrow')}</p>
          <h2 className="text-balance text-3xl font-bold tracking-tight text-[var(--text-primary)] md:text-4xl lg:text-5xl">
            {t('features.title')}
          </h2>
          <p className="mt-5 text-pretty text-lg leading-relaxed text-[var(--text-secondary)]">
            {t('features.subtitle')}
          </p>
        </motion.div>

        {/* Feature grid */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f, i) => (
            <motion.div
              key={f.title}
              initial={{ opacity: 0, y: 24 }}
              animate={inView ? { opacity: 1, y: 0 } : {}}
              transition={{ delay: i * 0.07, duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            >
              <div className="group relative h-full overflow-hidden rounded-2xl glass p-6 transition-all duration-300 hover:border-[var(--border-strong)] hover:shadow-[0_8px_32px_-8px_oklch(0_0_0/0.3)]">
                {/* Glow on hover */}
                <div
                  className="pointer-events-none absolute inset-0 -z-10 opacity-0 transition-opacity duration-500 group-hover:opacity-100 rounded-2xl"
                  style={{ background: `radial-gradient(circle at 50% 0%, ${f.glow}, transparent 70%)` }}
                />

                {/* Icon */}
                <div
                  className="mb-5 flex h-11 w-11 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-110"
                  style={{ background: `${f.glow}`, border: `1px solid ${f.color.replace(')', '/0.3)')}` }}
                >
                  <f.icon className="h-5 w-5" style={{ color: f.color }} />
                </div>

                <h3 className="mb-2.5 text-base font-semibold text-[var(--text-primary)]">{f.title}</h3>
                <p className="text-sm leading-relaxed text-[var(--text-tertiary)]">{f.desc}</p>

                {/* Bottom accent line */}
                <div
                  className="absolute bottom-0 left-0 h-0.5 w-0 rounded-full transition-all duration-500 group-hover:w-full"
                  style={{ background: `linear-gradient(to right, ${f.color}, transparent)` }}
                />
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
}
