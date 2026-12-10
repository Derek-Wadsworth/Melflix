import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const jellyfinTarget = env.JELLYFIN_PROXY_TARGET || 'http://localhost:8096'

  return {
    plugins: [react(), tailwindcss()],
    server: {
      proxy: {
        // Same-origin /jellyfin → Jellyfin server (avoids CORS in dev)
        '/jellyfin': {
          target: jellyfinTarget,
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/jellyfin/, ''),
        },
      },
    },
  }
})
