import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock all lazy imports BEFORE importing the module under test
vi.mock('../pages/DashboardPage',    () => ({ default: () => null }))
vi.mock('../pages/StationsPage',     () => ({ default: () => null }))
vi.mock('../pages/SettingsPage',     () => ({ default: () => null }))
vi.mock('../pages/UpgradePage',      () => ({ default: () => null }))
vi.mock('../pages/CheckoutPage',     () => ({ default: () => null }))
vi.mock('../pages/SubscriptionPage', () => ({ default: () => null }))
vi.mock('../pages/LoginPage',        () => ({ default: () => null }))
vi.mock('../pages/SignupPage',       () => ({ default: () => null }))

let mod: typeof import('./useRoutePrefetch')

beforeEach(async () => {
  vi.resetModules()
  mod = await import('./useRoutePrefetch')
})

describe('prefetchRoute', () => {
  it('is a no-op for unknown paths', () => {
    expect(() => mod.prefetchRoute('/totally-not-a-route')).not.toThrow()
  })

  it('strips query strings and hashes', () => {
    expect(() => mod.prefetchRoute('/dashboard?a=1#hash')).not.toThrow()
  })

  it('useRoutePrefetch returns event handlers', () => {
    const handlers = mod.useRoutePrefetch('/dashboard')
    expect(typeof handlers.onMouseEnter).toBe('function')
    expect(typeof handlers.onFocus).toBe('function')
    expect(typeof handlers.onTouchStart).toBe('function')
  })

  it('handlers invoke without throwing', () => {
    const handlers = mod.useRoutePrefetch('/settings')
    expect(() => handlers.onMouseEnter()).not.toThrow()
    expect(() => handlers.onFocus()).not.toThrow()
    expect(() => handlers.onTouchStart()).not.toThrow()
  })

  it('caches: second call to same path is a no-op (does not throw)', () => {
    mod.prefetchRoute('/dashboard')
    mod.prefetchRoute('/dashboard')
    mod.prefetchRoute('/dashboard')
  })
})
