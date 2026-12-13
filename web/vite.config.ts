import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const jellyfinTarget = env.JELLYFIN_PROXY_TARGET || 'http://localhost:8096'
  const apiTarget = env.API_PROXY_TARGET || 'http://localhost:3001'

  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: [
          'favicon.svg',
          'icons/icon-192.png',
          'icons/icon-512.png',
          'icons/apple-touch-icon.png',
        ],
        manifest: {
          name: 'MelFlix',
          short_name: 'MelFlix',
          description: 'Personal streaming for your Jellyfin library.',
          theme_color: '#141414',
          background_color: '#141414',
          display: 'standalone',
          orientation: 'any',
          start_url: '/',
          scope: '/',
          icons: [
            {
              src: 'icons/icon-192.png',
              sizes: '192x192',
              type: 'image/png',
            },
            {
              src: 'icons/icon-512.png',
              sizes: '512x512',
              type: 'image/png',
            },
            {
              src: 'icons/icon-512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          // Never treat Jellyfin API/streams as SPA navigations or cache them.
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [/^\/jellyfin/, /^\/yt/, /^\/api/],
          globPatterns: ['**/*.{js,css,html,ico,svg,png,webp,woff2}'],
        },
        devOptions: {
          enabled: false,
        },
      }),
    ],
    server: {
      proxy: {
        // Same-origin /jellyfin → Jellyfin server (avoids CORS in dev)
        '/jellyfin': {
          target: jellyfinTarget,
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/jellyfin/, ''),
        },
        // Same-origin /yt → YouTube Atom feeds (avoids CORS in dev)
        '/yt': {
          target: 'https://www.youtube.com',
          changeOrigin: true,
          secure: true,
          rewrite: (path) => path.replace(/^\/yt/, ''),
        },
        // Same-origin /api → MelFlix extras (watch-together); WebSocket enabled
        '/api': {
          target: apiTarget,
          changeOrigin: true,
          ws: true,
        },
      },
    },
  }
})
