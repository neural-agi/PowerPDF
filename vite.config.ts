import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig(({ mode }) => ({
  build: {
    license: { fileName: 'THIRD_PARTY_LICENSES.md' },
    outDir: mode === 'android' ? 'dist-android' : 'dist',
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      disable: mode === 'android',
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
    ...(mode === 'android'
      ? [
          {
            name: 'android-shell',
            transformIndexHtml: (html: string) => ({
              html: html.replaceAll('ByteTrim', 'Power PDF &amp; Image Editor'),
              tags: [
                {
                  tag: 'meta',
                  injectTo: 'head-prepend' as const,
                  attrs: {
                    'http-equiv': 'Content-Security-Policy',
                    content:
                      "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; connect-src 'self' blob:; worker-src 'self' blob:; object-src 'none'; frame-src 'none'; base-uri 'none'",
                  },
                },
              ],
            }),
            generateBundle() {
              this.emitFile({
                type: 'asset',
                fileName: 'android-webview.html',
                source:
                  '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Update Android System WebView</title><h1>Update Android System WebView</h1><p>Power PDF &amp; Image Editor needs Android System WebView 111 or later. Update Android System WebView in your app store, then reopen the app.</p></html>',
              })
            },
          } satisfies Plugin,
        ]
      : []),
  ],
}))
