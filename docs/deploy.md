# MelFlix deploy (Milestone 6)

Run Jellyfin, the built React app, and Caddy as one Compose stack. The browser talks to a **single origin** (`/` for MelFlix, `/jellyfin` for the API and streams).

## Production Compose

From the repo root (with Docker Desktop / Engine running):

```bash
cp .env.example .env
# Edit MELFLIX_MEDIA_PATH and other paths if needed
docker compose up -d --build
```

Open:

| URL | Purpose |
|-----|---------|
| http://localhost/ | MelFlix (Caddy → web) |
| http://localhost/jellyfin/ | Jellyfin via same origin |
| http://localhost/api/ | MelFlix extras API (watch-together WebSocket + rooms) |
| http://localhost/previews/{itemId}.mp4 | Movie and show hover/hero clips |
| http://localhost/yt/feeds/… | YouTube Atom feeds (proxied; curated channels + music playlists) |
| http://localhost:8096/ | Jellyfin direct (optional; useful for first-time wizard) |

Sign in with a Jellyfin user. On a phone (same LAN or Tailscale), open the MelFlix URL and use **Add to Home Screen** / install when the browser offers it.

### Rebuild the frontend after code changes

```bash
docker compose up -d --build web
```

## Tailscale (remote access, no open ports)

Do **not** port-forward MelFlix or Jellyfin to the public internet.

1. Install [Tailscale](https://tailscale.com/) on the MelFlix host and on Melissa’s phone/laptop.
2. Sign both devices into the same Tailscale account (or share the machine).
3. On the host, note the Tailscale IP or MagicDNS name (e.g. `melflix-pc`).
4. Set in `.env` (optional but helps Jellyfin absolute URLs):

   ```env
   MELFLIX_PUBLIC_URL=http://melflix-pc
   ```

5. Restart Compose, then open `http://melflix-pc/` (or the Tailscale IP) from the phone.

HTTPS via Tailscale Serve / Funnel is optional; for a private tailnet, HTTP on the MagicDNS name is enough for installable PWA on many phones. Prefer Tailscale Serve if you want HTTPS without exposing the machine.

## Backup routine

Irreplaceable pieces:

| What | Typical path (Compose defaults) | Notes |
|------|----------------------------------|--------|
| Jellyfin config + DB | `./jellyfin/config` | Includes SQLite (`data/jellyfin.db` or similar) and metadata |
| Jellyfin cache | `./jellyfin/cache` | Safe to drop; rebuilds |
| Media library | `MELFLIX_MEDIA_PATH` (default `./media`) | Keep a second copy of home videos offsite |

Suggested cadence:

1. **Weekly** — copy `jellyfin/config` to an external drive or cloud sync folder while containers are stopped (`docker compose stop jellyfin`), or use a consistent snapshot if your backup tool supports live files.
2. **After big library changes** — verify the media drive backup finished (photos/home movies first).
3. **Before upgrades** — snapshot `jellyfin/config` so you can roll back.

Example (host PowerShell, adjust destination):

```powershell
docker compose stop jellyfin
Copy-Item -Recurse -Force .\jellyfin\config D:\Backups\melflix-jellyfin-config-$(Get-Date -Format yyyyMMdd)
docker compose start jellyfin
```

## Dev vs production

| Mode | How |
|------|-----|
| Dev | `cd web && npm run dev` plus `cd api && npm run dev` — Vite proxies `/jellyfin` and `/api`, and serves `/previews` |
| Prod | `docker compose up -d --build` — Caddy terminates HTTP and proxies `/`, `/jellyfin`, `/api`, `/yt`, `/previews` |

Movie and show hover/hero clips live in `previews/` (gitignored MP4s). Generate them with `node scripts/generate-movie-previews.mjs` — see [`previews/README.md`](../previews/README.md).

### Watch together

On any title’s watch page, **Watch together** creates a short room code and copies a share link (`/watch/:itemId?room=CODE`). Both clients stream from Jellyfin independently; the API syncs play / pause / seek over a WebSocket at `/api/watch`. Rooms live in memory and expire when empty for a few minutes.

PWA service worker is enabled for production builds only; it does not cache `/jellyfin` streams, `/api`, `/previews`, or `/yt` feed requests.

### Curated YouTube channels and Music playlists

Channel list lives in `web/src/lib/youtubeChannels.ts`. Music genre playlists live in `web/src/lib/musicPlaylists.ts` (one YouTube `list=` id per genre; carousels sort by views). Sync both into local catalogs with `node scripts/sync-music-catalog.mjs` (yt-dlp; no Google API quota) → `musicCatalog.json` + `channelCatalog.json`. Atom feeds are fallback only (YouTube often returns 503). Video tags live in `web/src/lib/youtubeVideoTags.ts` and are included in search. After changing channels, playlists, tags, catalog, or YouTube UI, rebuild the web image (`docker compose up -d --build web`) and restart Caddy if you changed the Caddyfile (`docker compose up -d caddy`).
