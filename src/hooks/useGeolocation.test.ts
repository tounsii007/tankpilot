import { describe, it, expect, afterEach, vi } from 'vitest'
import { renderHook, act, waitFor } from '@testing-library/react'
import { useGeolocation } from './useGeolocation'

/**
 * jsdom doesn't ship navigator.geolocation, so we install a thin mock and
 * verify the hook drives it correctly. Tests cover:
 *   - "unsupported" path when navigator.geolocation is undefined
 *   - the happy path (status: ok + position + accuracy passed through)
 *   - all three normalised error codes (denied/unavailable/timeout)
 *   - that `enableHighAccuracy: true` is the default (key precision behaviour)
 */

type GeoPosition = {
  coords: { latitude: number; longitude: number; accuracy: number }
  timestamp: number
}
type GeoError = { code: 1 | 2 | 3; message: string }

interface MockGeo {
  getCurrentPosition: ReturnType<typeof vi.fn>
}

function installGeo(impl: (success: (p: GeoPosition) => void, err: (e: GeoError) => void, opts?: PositionOptions) => void): MockGeo {
  const mock: MockGeo = { getCurrentPosition: vi.fn(impl) }
  Object.defineProperty(globalThis.navigator, 'geolocation', {
    value: mock, configurable: true,
  })
  return mock
}

function uninstallGeo() {
  Object.defineProperty(globalThis.navigator, 'geolocation', {
    value: undefined, configurable: true,
  })
}

afterEach(() => { uninstallGeo() })

describe('useGeolocation', () => {
  it('starts in idle state', () => {
    installGeo(() => { /* no-op */ })
    const { result } = renderHook(() => useGeolocation())
    expect(result.current.status).toBe('idle')
    expect(result.current.position).toBeNull()
    expect(result.current.error).toBeNull()
  })

  it('reports unsupported when navigator.geolocation is missing', async () => {
    uninstallGeo()
    const { result } = renderHook(() => useGeolocation())
    act(() => result.current.request())
    await waitFor(() => expect(result.current.status).toBe('error'))
    expect(result.current.error?.code).toBe('unsupported')
  })

  it('passes through a successful position with accuracy', async () => {
    installGeo((success) => {
      success({ coords: { latitude: 48.1374, longitude: 11.5755, accuracy: 12 }, timestamp: 1_700_000_000_000 })
    })
    const { result } = renderHook(() => useGeolocation())
    act(() => result.current.request())
    await waitFor(() => expect(result.current.status).toBe('ok'))
    expect(result.current.position).toEqual({
      lat: 48.1374, lon: 11.5755, accuracyM: 12, timestamp: 1_700_000_000_000,
    })
    expect(result.current.error).toBeNull()
  })

  it('maps code=1 to "denied"', async () => {
    installGeo((_s, fail) => fail({ code: 1, message: 'denied' }))
    const { result } = renderHook(() => useGeolocation())
    act(() => result.current.request())
    await waitFor(() => expect(result.current.status).toBe('error'))
    expect(result.current.error?.code).toBe('denied')
  })

  it('maps code=2 to "unavailable"', async () => {
    installGeo((_s, fail) => fail({ code: 2, message: 'unavailable' }))
    const { result } = renderHook(() => useGeolocation())
    act(() => result.current.request())
    await waitFor(() => expect(result.current.status).toBe('error'))
    expect(result.current.error?.code).toBe('unavailable')
  })

  it('maps code=3 to "timeout"', async () => {
    installGeo((_s, fail) => fail({ code: 3, message: 'timeout' }))
    const { result } = renderHook(() => useGeolocation())
    act(() => result.current.request())
    await waitFor(() => expect(result.current.status).toBe('error'))
    expect(result.current.error?.code).toBe('timeout')
  })

  it('defaults to enableHighAccuracy=true (precision)', async () => {
    const mock = installGeo((_s, _f, opts) => {
      expect(opts?.enableHighAccuracy).toBe(true)
      expect(opts?.timeout).toBe(15_000)
      expect(opts?.maximumAge).toBe(0)
    })
    const { result } = renderHook(() => useGeolocation())
    act(() => result.current.request())
    expect(mock.getCurrentPosition).toHaveBeenCalledOnce()
  })

  it('forwards custom options', () => {
    const mock = installGeo((_s, _f, opts) => {
      expect(opts?.enableHighAccuracy).toBe(false)
      expect(opts?.timeout).toBe(5_000)
      expect(opts?.maximumAge).toBe(60_000)
    })
    const { result } = renderHook(() => useGeolocation({ enableHighAccuracy: false, timeoutMs: 5_000, maximumAgeMs: 60_000 }))
    act(() => result.current.request())
    expect(mock.getCurrentPosition).toHaveBeenCalledOnce()
  })

  it('reset() returns to idle state', async () => {
    installGeo((success) => success({ coords: { latitude: 1, longitude: 2, accuracy: 3 }, timestamp: 0 }))
    const { result } = renderHook(() => useGeolocation())
    act(() => result.current.request())
    await waitFor(() => expect(result.current.status).toBe('ok'))
    act(() => result.current.reset())
    expect(result.current.status).toBe('idle')
    expect(result.current.position).toBeNull()
  })
})
