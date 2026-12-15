import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      workbox: { clientsClaim: true, skipWaiting: true, cleanupOutdatedCaches: true, importScripts: ['push-sw.js'], navigateFallbackDenylist: [/^\/api\//] },
      manifest: {
        name: 'YT Hub',
        short_name: 'YT Hub',
        description: 'Tus vídeos de YouTube: qué toca hoy y nada más.',
        lang: 'es',
        start_url: '/',
        display: 'standalone',
        background_color: '#FBFBFA',
        theme_color: '#FBFBFA',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      }
    })
  ]
})
