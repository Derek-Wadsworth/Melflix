# MelFlix

A personal Netflix-style streaming app for Melissa, built on [Jellyfin](https://jellyfin.org/). Jellyfin owns the library, metadata, accounts, transcoding, and watch history. The custom React frontend is the product surface — browsing, playback, and a few couple-only extras.

## Goals

- Browse owned media as posters, rows, and detail pages
- Reliable in-browser playback with resume, subtitles, and audio tracks
- Work well on laptop and phone (installable PWA)
- Features that only make sense for two people (shared watchlist, movie-night picker)
- Cost nothing beyond hardware you already have

## Non-goals (for now)

- Native TV apps
- Sourcing or redistributing content you don’t own
- Multi-user scaling, public sign-ups, or monetization
- Recommendation algorithms

## Quick start

### 1. Jellyfin only (first-time library setup)

Prerequisites: [Docker Desktop](https://www.docker.com/products/docker-desktop/) (or Docker Engine + Compose), plus a few test media files (see [`media/README.md`](media/README.md)).

```bash
cp .env.example .env
docker compose up -d jellyfin
```

Open http://localhost:8096, finish the wizard, add a library pointed at `/media`, create two users, and confirm playback in Jellyfin’s UI.

### 2. MelFlix web app (dev)

```bash
cd web
npm install
npm run dev
```

Open the Vite URL (usually http://localhost:5173), sign in with either Jellyfin account, and confirm a refresh keeps the session.

The Vite proxy maps `/jellyfin` → Jellyfin and `/api` → the MelFlix extras API (watch-together) so the browser stays on one origin (no CORS). For Watch together in dev, also run the API: `cd api && npm run dev`.

### 3. Full stack (production-style)

Builds the React app, serves it behind Caddy with Jellyfin at `/jellyfin`:

```bash
docker compose up -d --build
```

Open http://localhost/ — see [`docs/deploy.md`](docs/deploy.md) for Tailscale remote access, PWA install, and backups.

## Architecture

```text
Browser (React app / PWA)
  |
  +-- Caddy (single origin)
        +-- /         -> MelFlix frontend (nginx)
        +-- /jellyfin -> Jellyfin (:8096)
        +-- /yt       -> YouTube Atom feeds (curated channels)
        +-- /api      -> MelFlix API (watch-together; Milestone 7 extras later)
        +-- /previews -> 15s movie hover/hero MP4s
```

Curated YouTube rows (e.g. Stephanie Soo) appear on Home and under **YouTube**. Edit channels in `web/src/lib/youtubeChannels.ts`. Playback uses YouTube’s official embed — videos are not downloaded.

Dev uses Vite’s proxy instead of Caddy. Remote access: Tailscale only — no open ports.

## Roadmap

| Milestone | Focus |
|-----------|--------|
| 0 | Environment and test library |
| 1 | Vite/React scaffold and Jellyfin login |
| 2 | Library browsing (rows, posters, hero) |
| 3 | Detail pages |
| 4 | Video playback |
| 5 | Search and navigation polish |
| 6 | Mobile, PWA, Docker deploy ← **you are here** |
| 7 | Couple features (watchlist, picker) |
| 8 | Stretch goals |

Full plan: [`docs/design.md`](docs/design.md) and [`docs/Melflix_Design_Document.pdf`](docs/Melflix_Design_Document.pdf). Deploy notes: [`docs/deploy.md`](docs/deploy.md).

## License / content

MelFlix is for personal use of media you own (home videos, ripped discs where legal, public-domain films). Do not commit copyrighted media into this repository.
