import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import type { Plugin, PreviewServer, ViteDevServer } from 'vite'

const webRoot = path.dirname(fileURLToPath(import.meta.url))
const PREVIEW_FILE = /^\/previews\/([A-Za-z0-9_-]+)\.mp4$/

/** Serve gitignored MP4s from ../previews with HTTP Range (needed for <video>). */
function moviePreviewsPlugin(dir: string): Plugin {
  const attach = (server: ViteDevServer | PreviewServer) => {
    server.middlewares.use((req, res, next) => {
      const url = req.url?.split('?')[0] ?? ''
      const match = PREVIEW_FILE.exec(url)
      if (!match || (req.method !== 'GET' && req.method !== 'HEAD')) {
        next()
        return
      }
      const file = path.join(dir, `${match[1]}.mp4`)
      if (!fs.existsSync(file)) {
        res.statusCode = 404
        res.end()
        return
      }
      const stat = fs.statSync(file)
      const range = req.headers.range
      res.setHeader('Accept-Ranges', 'bytes')
      res.setHeader('Content-Type', 'video/mp4')
      res.setHeader('Cache-Control', 'public, max-age=86400')
      if (req.method === 'HEAD') {
        res.setHeader('Content-Length', String(stat.size))
        res.statusCode = 200
        res.end()
        return
      }
      if (range) {
        const parts = /bytes=(\d*)-(\d*)/.exec(range)
        const start = parts?.[1] ? Number(parts[1]) : 0
        const end = parts?.[2] ? Number(parts[2]) : stat.size - 1
        if (start >= stat.size || end >= stat.size || start > end) {
          res.statusCode = 416
          res.setHeader('Content-Range', `bytes */${stat.size}`)
          res.end()
          return
        }
        res.statusCode = 206
        res.setHeader('Content-Range', `bytes ${start}-${end}/${stat.size}`)
        res.setHeader('Content-Length', String(end - start + 1))
        fs.createReadStream(file, { start, end }).pipe(res)
        return
      }
      res.statusCode = 200
      res.setHeader('Content-Length', String(stat.size))
      fs.createReadStream(file).pipe(res)
    })
  }

  return {
    name: 'melflix-movie-previews',
    configureServer: attach,
    configurePreviewServer: attach,
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const jellyfinTarget = env.JELLYFIN_PROXY_TARGET || 'http://localhost:8096'
  const apiTarget = env.API_PROXY_TARGET || 'http://localhost:3001'
  const previewsDir = path.resolve(
    webRoot,
    env.MELFLIX_PREVIEWS_PATH || '../previews',
  )

  return {
    plugins: [
      moviePreviewsPlugin(previewsDir),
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
          navigateFallbackDenylist: [/^\/jellyfin/, /^\/yt/, /^\/api/, /^\/previews/],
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
