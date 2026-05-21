export type PlanId = 'free' | 'plus' | 'pro'
export type BillingCycle = 'monthly' | 'yearly'

export interface PlanFeature {
  key: string
  label: string
  description?: string
  included: boolean | string  // true | false | "Premium" or numeric "5 Fahrzeuge"
}

export interface Plan {
  id: PlanId
  name: string
  tagline: string
  priceMonthly: number   // EUR per month
  priceYearly:  number   // EUR per month when paying yearly
  badge?: string
  accent: string
  popular?: boolean
  features: PlanFeature[]
}

/* ─── Feature flags ───────────────────────────────────────────────────────── */
export const FEATURE_KEYS = {
  vehicles: 'vehicles',
  priceAlerts: 'priceAlerts',
  history: 'history',
  predict: 'predict',
  routePlanner: 'routePlanner',
  csvExport: 'csvExport',
  adFree: 'adFree',
  priority: 'priority',
  multiUser: 'multiUser',
  api: 'api',
} as const
export type FeatureKey = typeof FEATURE_KEYS[keyof typeof FEATURE_KEYS]

/* ─── Plans definition ────────────────────────────────────────────────────── */
export const PLANS: Plan[] = [
  {
    id: 'free',
    name: 'Free',
    tagline: 'Für Gelegenheits-Tanker',
    priceMonthly: 0,
    priceYearly:  0,
    accent: 'oklch(0.70 0.018 250)',
    features: [
      { key: FEATURE_KEYS.vehicles,      label: 'Fahrzeuge',                included: '1 Fahrzeug' },
      { key: FEATURE_KEYS.priceAlerts,   label: 'Preisalarme',              included: '3 Alarme' },
      { key: FEATURE_KEYS.history,       label: 'Tank-Historie',            included: '30 Tage' },
      { key: FEATURE_KEYS.predict,       label: 'KI-Preisvorhersage',       included: false },
      { key: FEATURE_KEYS.routePlanner,  label: 'Routen-Planer',            included: false },
      { key: FEATURE_KEYS.csvExport,     label: 'CSV-Export',               included: false },
      { key: FEATURE_KEYS.adFree,        label: 'Werbefrei',                included: false },
      { key: FEATURE_KEYS.priority,      label: 'Priority-Support',         included: false },
      { key: FEATURE_KEYS.multiUser,     label: 'Mehrbenutzer-Account',     included: false },
      { key: FEATURE_KEYS.api,           label: 'API-Zugriff',              included: false },
    ],
  },
  {
    id: 'plus',
    name: 'Plus',
    tagline: 'Für regelmäßige Pendler',
    priceMonthly: 4.99,
    priceYearly:  3.99,
    popular: true,
    badge: 'Beliebt',
    accent: 'oklch(0.65 0.24 252)',
    features: [
      { key: FEATURE_KEYS.vehicles,      label: 'Fahrzeuge',                included: '3 Fahrzeuge' },
      { key: FEATURE_KEYS.priceAlerts,   label: 'Preisalarme',              included: 'Unbegrenzt' },
      { key: FEATURE_KEYS.history,       label: 'Tank-Historie',            included: '12 Monate' },
      { key: FEATURE_KEYS.predict,       label: 'KI-Preisvorhersage',       included: true },
      { key: FEATURE_KEYS.routePlanner,  label: 'Routen-Planer',            included: true },
      { key: FEATURE_KEYS.csvExport,     label: 'CSV-Export',               included: true },
      { key: FEATURE_KEYS.adFree,        label: 'Werbefrei',                included: true },
      { key: FEATURE_KEYS.priority,      label: 'Priority-Support',         included: false },
      { key: FEATURE_KEYS.multiUser,     label: 'Mehrbenutzer-Account',     included: false },
      { key: FEATURE_KEYS.api,           label: 'API-Zugriff',              included: false },
    ],
  },
  {
    id: 'pro',
    name: 'Pro',
    tagline: 'Für Flotten & Profis',
    priceMonthly: 12.99,
    priceYearly:  9.99,
    badge: 'Business',
    accent: 'oklch(0.68 0.27 340)',
    features: [
      { key: FEATURE_KEYS.vehicles,      label: 'Fahrzeuge',                included: 'Unbegrenzt' },
      { key: FEATURE_KEYS.priceAlerts,   label: 'Preisalarme',              included: 'Unbegrenzt' },
      { key: FEATURE_KEYS.history,       label: 'Tank-Historie',            included: 'Unbegrenzt' },
      { key: FEATURE_KEYS.predict,       label: 'KI-Preisvorhersage',       included: true },
      { key: FEATURE_KEYS.routePlanner,  label: 'Routen-Planer',            included: true },
      { key: FEATURE_KEYS.csvExport,     label: 'CSV-Export',               included: true },
      { key: FEATURE_KEYS.adFree,        label: 'Werbefrei',                included: true },
      { key: FEATURE_KEYS.priority,      label: 'Priority-Support',         included: true },
      { key: FEATURE_KEYS.multiUser,     label: 'Mehrbenutzer-Account',     included: 'Bis 10 Nutzer' },
      { key: FEATURE_KEYS.api,           label: 'API-Zugriff',              included: true },
    ],
  },
]

/* ─── Helpers ─────────────────────────────────────────────────────────────── */
export function getPlan(id: PlanId): Plan {
  return PLANS.find(p => p.id === id) ?? PLANS[0]
}

export function priceFor(plan: Plan, cycle: BillingCycle): number {
  return cycle === 'monthly' ? plan.priceMonthly : plan.priceYearly
}

export function yearlySavingsPct(plan: Plan): number {
  if (plan.priceMonthly === 0) return 0
  return Math.round((1 - plan.priceYearly / plan.priceMonthly) * 100)
}

export function hasFeature(planId: PlanId, key: FeatureKey): boolean {
  const plan = getPlan(planId)
  const f = plan.features.find(x => x.key === key)
  if (!f) return false
  return f.included !== false
}

export function getFeatureValue(planId: PlanId, key: FeatureKey): boolean | string {
  const plan = getPlan(planId)
  const f = plan.features.find(x => x.key === key)
  return f?.included ?? false
}
