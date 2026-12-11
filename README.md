# MelFlix

A personal Netflix-style streaming app for Melissa, built on [Jellyfin](https://jellyfin.org/). Jellyfin owns the library, metadata, accounts, transcoding, and watch history. The custom React frontend is the product surface — browsing, playback, and a few couple-only extras.

## Goals

- Browse owned media as posters, rows, and detail pages
- Reliable in-browser playback with resume, subtitles, and audio tracks
- Work well on laptop and phone (PWA later)
- Features that only make sense for two people (shared watchlist, movie-night picker)
- Cost nothing beyond hardware you already have

## Non-goals (for now)

- Native TV apps
- Sourcing or redistributing content you don’t own
- Multi-user scaling, public sign-ups, or monetization
- Recommendation algorithms

## Quick start

### 1. Jellyfin (Milestone 0)

Prerequisites: [Docker Desktop](https://www.docker.com/products/docker-desktop/) (or Docker Engine + Compose), plus a few test media files (see [`media/README.md`](media/README.md)).

```bash
cp .env.example .env
docker compose up -d
```

Open http://localhost:8096, finish the wizard, add a library pointed at `/media`, create two users, and confirm playback in Jellyfin’s UI.

### 2. MelFlix web app (Milestone 1)

```bash
cd web
npm install
npm run dev
```

Open the Vite URL (usually http://localhost:5173), sign in with either Jellyfin account, and confirm a refresh keeps the session.

The Vite proxy maps `/jellyfin` → your Jellyfin server so the browser stays on one origin (no CORS).

## Architecture (target)

```text
Browser (React app)
  |
  +-- Caddy (single origin)
        +-- /         -> MelFlix frontend
        +-- /jellyfin -> Jellyfin (:8096)
        +-- /api      -> extras API (Milestone 7)
```

Dev today uses Vite’s proxy instead of Caddy. Remote access later: Tailscale only — no open ports.

## Roadmap

| Milestone | Focus |
|-----------|--------|
| 0 | Environment and test library |
| 1 | Vite/React scaffold and Jellyfin login |
| 2 | Library browsing (rows, posters, hero) ← **you are here** |
| 3 | Detail pages |
| 4 | Video playback |
| 5 | Search and navigation polish |
| 6 | Mobile, PWA, Docker deploy |
| 7 | Couple features (watchlist, picker) |
| 8 | Stretch goals |

Full plan: [`docs/design.md`](docs/design.md) and [`docs/Melflix_Design_Document.pdf`](docs/Melflix_Design_Document.pdf).

## License / content

MelFlix is for personal use of media you own (home videos, ripped discs where legal, public-domain films). Do not commit copyrighted media into this repository.
