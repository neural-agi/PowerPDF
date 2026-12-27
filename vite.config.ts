import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  build: {
    license: { fileName: 'THIRD_PARTY_LICENSES.md' },
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      workbox: {
        globPatterns: ['**/*.{html,js,css,png,ico,webmanifest,md,txt}'],
        navigateFallback: 'index.html',
      },
      manifest: {
        id: '/',
        name: 'ByteTrim',
        short_name: 'ByteTrim',
        description: 'A private, offline image and PDF workspace.',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        theme_color: '#18233a',
        background_color: '#f4f6fa',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          {
            src: '/icons/maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
    }),
  ],
})
