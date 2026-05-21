import { defineConfig, defineProject } from 'vitest/config'
import react from '@vitejs/plugin-react'
import path from 'node:path'

/**
 * Two test projects:
 * - "client" runs in jsdom for React components, uses the setup file with
 *   localStorage/matchMedia stubs.
 * - "server" runs in Node for backend code (DB, hashing, JWT) — no React.
 */
export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  test: {
    projects: [
      defineProject({
        plugins: [react()],
        resolve: {
          alias: { '@': path.resolve(__dirname, './src') },
        },
        test: {
          name: 'client',
          environment: 'jsdom',
          globals: true,
          setupFiles: ['./src/test/setup.ts'],
          css: false,
          include: ['src/**/*.{test,spec}.{ts,tsx}'],
        },
      }),
      defineProject({
        test: {
          name: 'server',
          environment: 'node',
          globals: true,
          include: ['server/**/*.{test,spec}.{ts,tsx}'],
          // bcrypt cost 12 + JWT signing + DB writes are CPU-bound. Default 5s
          // is too tight when several long auth flow tests run concurrently
          // under load — bump to 15s to absorb scheduler jitter.
          testTimeout: 15_000,
        },
      }),
    ],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      include: ['src/**/*.{ts,tsx}', 'server/**/*.ts'],
      exclude: ['**/*.{test,spec}.{ts,tsx}', 'src/test/**'],
    },
  },
})
