# MelFlix web

React frontend for MelFlix (Vite + TypeScript + Tailwind).

## Develop

From the repo root, start Jellyfin (`docker compose up -d`), then:

```bash
cd web
cp ../.env.example .env   # optional; defaults work for local Jellyfin on :8096
npm install
npm run dev
```

Open the printed local URL (usually http://localhost:5173). The Vite proxy maps `/jellyfin` → Jellyfin so the browser talks to a single origin.

## Scripts

- `npm run dev` — Vite dev server with Jellyfin proxy
- `npm run build` — production build to `dist/`
- `npm run preview` — serve the production build locally
