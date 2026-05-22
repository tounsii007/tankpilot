import '@testing-library/jest-dom/vitest'
import { afterEach, beforeEach, vi } from 'vitest'
import { cleanup } from '@testing-library/react'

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

  // Always override Element.animate so framer-motion exit animations resolve
  // instantly in jsdom. jsdom 25+ ships its own animate() that never fires
  // onfinish, which causes AnimatePresence to hang in v12. We force onfinish
  // to fire in the next microtask so tests don't have to wait for real time.
  Object.defineProperty(Element.prototype, 'animate', {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation(() => {
      let onfinish: (() => void) | null = null
      const animation = {
        finished: Promise.resolve(),
        cancel: vi.fn(),
        play: vi.fn(),
        pause: vi.fn(),
        reverse: vi.fn(),
        commitStyles: vi.fn(),
        persist: vi.fn(),
        updatePlaybackRate: vi.fn(),
        playState: 'finished' as AnimationPlayState,
        ready: Promise.resolve<Animation>(undefined as unknown as Animation),
        startTime: 0,
        currentTime: 0,
        id: '',
        pending: false,
        timeline: null,
        replaceState: 'active' as AnimationReplaceState,
        oncancel: null,
        onremove: null,
        effect: null,
        get onfinish() { return onfinish },
        set onfinish(fn) {
          onfinish = fn
          if (fn) Promise.resolve().then(fn)
        },
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(() => false),
      }
      return animation
    }),
  })
})
