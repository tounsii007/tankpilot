import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'node:path'

const API_PORT = process.env.API_PORT ?? '3001'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    proxy: {
      '/api': {
        target: `http://localhost:${API_PORT}`,
        changeOrigin: false,
      },
    },
  },
  build: {
    // Lowered from the Vite default (500). We size-budget each chunk so a regression
    // (e.g. an accidental top-level import of recharts) trips the warning early.
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        // Rolldown (Vite 8) replaced the object form of `manualChunks` with
        // `codeSplitting.groups`, matched against module ids by regex. `[\\/]`
        // is the cross-platform path separator recommended by Rolldown.
        codeSplitting: {
          groups: [
            { name: 'vendor-react',    test: /node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/ },
            { name: 'vendor-motion',   test: /node_modules[\\/](framer-motion|motion-dom|motion-utils)[\\/]/ },
            { name: 'vendor-recharts', test: /node_modules[\\/]recharts[\\/]/ },
            { name: 'vendor-icons',    test: /node_modules[\\/]lucide-react[\\/]/ },
            { name: 'vendor-leaflet',  test: /node_modules[\\/](leaflet|react-leaflet|@react-leaflet)[\\/]/ },
            // PayPal / Stripe SDKs are loaded dynamically via script tag from
            // CheckoutPage — they don't show up in the bundle. We keep the
            // entries here as a safety net: if a future patch starts importing
            // them at module scope, they land in a dedicated chunk instead of
            // bloating the main index.
            { name: 'vendor-payment',  test: /node_modules[\\/](@stripe|@paypal)[\\/]/ },
            { name: 'vendor-qr',       test: /node_modules[\\/]qrcode[\\/]/ },
          ],
        },
      },
    },
  },
})
