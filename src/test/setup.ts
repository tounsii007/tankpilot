import '@testing-library/jest-dom/vitest'
import { afterEach, beforeEach, vi } from 'vitest'
import { cleanup } from '@testing-library/react'
import { MotionGlobalConfig } from 'framer-motion'

/**
 * Make framer-motion animations instant in jsdom. Without this, v12 drives
 * exit animations through the Web Animations API, whose completion never
 * fires under jsdom — so `AnimatePresence` never unmounts and tests that
 * assert an element disappears (dropdown close, modal exit) time out.
 */
MotionGlobalConfig.skipAnimations = true

/**
 * Provide a deterministic in-memory localStorage that works across Node
 * versions (Node 22+ has experimental Web Storage requiring --localstorage-file
 * which conflicts with jsdom). We install our own implementation on the
 * global before any test code runs.
 */
class MemoryStorage implements Storage {
  private store = new Map<string, string>()
  get length() { return this.store.size }
  key(index: number) { return Array.from(this.store.keys())[index] ?? null }
  getItem(key: string) { return this.store.get(key) ?? null }
  setItem(key: string, value: string) { this.store.set(key, String(value)) }
  removeItem(key: string) { this.store.delete(key) }
  clear() { this.store.clear() }
}

const memoryLocalStorage = new MemoryStorage()
const memorySessionStorage = new MemoryStorage()

Object.defineProperty(globalThis, 'localStorage', {
  value: memoryLocalStorage,
  writable: true,
  configurable: true,
})
Object.defineProperty(globalThis, 'sessionStorage', {
  value: memorySessionStorage,
  writable: true,
  configurable: true,
})
if (typeof window !== 'undefined') {
  Object.defineProperty(window, 'localStorage', {
    value: memoryLocalStorage,
    writable: true,
    configurable: true,
  })
  Object.defineProperty(window, 'sessionStorage', {
    value: memorySessionStorage,
    writable: true,
    configurable: true,
  })
}

// Cleanup DOM and localStorage between tests
afterEach(() => {
  cleanup()
  memoryLocalStorage.clear()
  memorySessionStorage.clear()
  document.documentElement.className = ''
  document.documentElement.lang = ''
})

beforeEach(() => {
  // Mock matchMedia for ThemeContext (system theme detection)
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  })

  // Mock scrollTo
  Object.defineProperty(window, 'scrollTo', {
    writable: true,
    configurable: true,
    value: vi.fn(),
  })

  // Mock Element.animate so framer-motion runs without WebAPI errors
  if (!Element.prototype.animate) {
    Element.prototype.animate = vi.fn().mockReturnValue({
      finished: Promise.resolve(),
      cancel: vi.fn(),
      play: vi.fn(),
      pause: vi.fn(),
    })
  }
})
