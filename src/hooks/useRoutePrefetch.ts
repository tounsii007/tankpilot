/**
 * Eager-preload lazy route chunks on link hover / focus.
 *
 * React.lazy() chunks normally load only when the user clicks the link.
 * For frequently-used pages we can warm the chunk cache when the user
 * just hovers (mouse enter) or focuses the link via keyboard — making
 * the actual navigation feel instant.
 */

const loaders: Record<string, () => Promise<unknown>> = {
  '/dashboard':    () => import('../pages/DashboardPage'),
  '/stations':     () => import('../pages/StationsPage'),
  '/settings':     () => import('../pages/SettingsPage'),
  '/upgrade':      () => import('../pages/UpgradePage'),
  '/checkout':     () => import('../pages/CheckoutPage'),
  '/subscription': () => import('../pages/SubscriptionPage'),
  '/login':        () => import('../pages/LoginPage'),
  '/signup':       () => import('../pages/SignupPage'),
}

const prefetched = new Set<string>()

export function prefetchRoute(path: string): void {
  // Normalize: drop query/hash, ignore unknown
  const clean = path.split(/[?#]/)[0]
  if (prefetched.has(clean)) return
  const loader = loaders[clean]
  if (!loader) return
  prefetched.add(clean)
  loader().catch(() => {
    // Allow retry on next hover if it failed
    prefetched.delete(clean)
  })
}

/**
 * Hook returning event handlers to attach to a <Link> (or any element):
 *
 *   <Link to="/dashboard" {...useRoutePrefetch('/dashboard')}>…</Link>
 */
export function useRoutePrefetch(path: string) {
  return {
    onMouseEnter: () => prefetchRoute(path),
    onFocus:      () => prefetchRoute(path),
    onTouchStart: () => prefetchRoute(path),
  }
}
