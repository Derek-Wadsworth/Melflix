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
const AVATAR_EXTS = new Set(['.png', '.webp', '.jpg', '.jpeg', '.svg', '.gif'])
const AVATAR_CATALOG_ID = 'virtual:avatar-catalog'
const AVATAR_CATALOG_RESOLVED = `\0${AVATAR_CATALOG_ID}`

function humanizeAvatarName(value: string): string {
  return value
    .replace(/\.[^.]+$/, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (ch) => ch.toUpperCase())
}

function scanAvatarCatalog(avatarsDir: string) {
  const categories: { id: string; name: string; description: string }[] = []
  const avatars: { id: string; name: string; category: string; src: string }[] = []
  if (!fs.existsSync(avatarsDir)) return { categories, avatars }

  const folders = fs
    .readdirSync(avatarsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b))

  for (const folder of folders) {
    const dir = path.join(avatarsDir, folder)
    const files = fs
      .readdirSync(dir, { withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => entry.name)
      .filter((name) => AVATAR_EXTS.has(path.extname(name).toLowerCase()))
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }))

    if (files.length === 0) continue

    categories.push({
      id: folder,
      name: humanizeAvatarName(folder),
      description: files.length === 1 ? '1 icon' : `${files.length} icons`,
    })

    for (const file of files) {
      const stem = file.slice(0, file.length - path.extname(file).length)
      avatars.push({
        id: `${folder}/${stem}`,
        name: humanizeAvatarName(stem) || stem,
        category: folder,
        src: `/avatars/${encodeURIComponent(folder)}/${encodeURIComponent(file)}`,
      })
    }
  }

  return { categories, avatars }
}

function isInsideDir(file: string, dir: string): boolean {
  const resolvedFile = path.resolve(file)
  const resolvedDir = path.resolve(dir)
  return resolvedFile === resolvedDir || resolvedFile.startsWith(resolvedDir + path.sep)
}

/** Scan public/avatars/<category>/ for profile icons. Each folder is a picker category. */
function avatarCatalogPlugin(avatarsDir: string): Plugin {
  const invalidate = (server: ViteDevServer, file: string) => {
    if (!isInsideDir(file, avatarsDir)) return
    const mod = server.moduleGraph.getModuleById(AVATAR_CATALOG_RESOLVED)
    if (mod) server.moduleGraph.invalidateModule(mod)
    server.ws.send({ type: 'full-reload' })
  }

  return {
    name: 'melflix-avatar-catalog',
    resolveId(id) {
      if (id === AVATAR_CATALOG_ID) return AVATAR_CATALOG_RESOLVED
    },
    load(id) {
      if (id !== AVATAR_CATALOG_RESOLVED) return
      return `export default ${JSON.stringify(scanAvatarCatalog(avatarsDir))}`
    },
    configureServer(server) {
      fs.mkdirSync(avatarsDir, { recursive: true })
      server.watcher.add(avatarsDir)
      const onFsEvent = (file: string) => invalidate(server, file)
      server.watcher.on('add', onFsEvent)
      server.watcher.on('unlink', onFsEvent)
      server.watcher.on('change', onFsEvent)
      server.watcher.on('addDir', onFsEvent)
      server.watcher.on('unlinkDir', onFsEvent)
    },
  }
}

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
  const avatarsDir = path.resolve(webRoot, 'public/avatars')

  return {
    plugins: [
      moviePreviewsPlugin(previewsDir),
      avatarCatalogPlugin(avatarsDir),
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
          globPatterns: ['**/*.{js,css,html,ico,svg,png,jpg,jpeg,webp,gif,woff2}'],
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
          // YouTube often 503s Atom feeds when the proxy UA looks non-browser.
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
            Accept: 'application/atom+xml,application/xml;q=0.9,*/*;q=0.8',
          },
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
