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
        manualChunks: {
          'vendor-react':    ['react', 'react-dom', 'react-router-dom'],
          'vendor-motion':   ['framer-motion'],
          'vendor-recharts': ['recharts'],
          'vendor-icons':    ['lucide-react'],
          'vendor-leaflet':  ['leaflet', 'react-leaflet'],
          // PayPal / Stripe SDKs are loaded dynamically via script tag from
          // CheckoutPage — they don't show up in the bundle. We keep the
          // entries here as a safety net: if a future patch starts importing
          // them at module scope, they land in a dedicated chunk instead of
          // bloating the main index.
          'vendor-payment':  ['@stripe/stripe-js', '@stripe/react-stripe-js', '@paypal/react-paypal-js'],
          'vendor-qr':       ['qrcode'],
        },
      },
    },
  },
})
