# MelFlix

A personal Netflix-style streaming app for Melissa, built on [Jellyfin](https://jellyfin.org/). Jellyfin owns the library, metadata, accounts, transcoding, and watch history. The custom React frontend (coming next) is the product surface — browsing, playback, and a few couple-only extras.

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

## Milestone 0: Jellyfin environment

This repo currently ships the media-server baseline. Done when both accounts can play every test file in Jellyfin’s own web UI.

### Prerequisites

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (or Docker Engine + Compose)
- A handful of test media files (see [`media/README.md`](media/README.md))

### Setup

1. Copy env defaults:

   ```bash
   cp .env.example .env
   ```

2. Put test files under `media/` using Jellyfin’s naming convention, for example:

   ```text
   media/Movies/Big Buck Bunny (2008)/Big Buck Bunny (2008).mp4
   ```

3. Start Jellyfin:

   ```bash
   docker compose up -d
   ```

4. Open http://localhost:8096 and finish the first-run wizard:

   - Add a media library pointed at `/media` inside the container (the host `media/` folder)
   - Create two user accounts (you as admin, Melissa as a second user)
   - Scan the library and confirm playback in Jellyfin’s UI

5. Stop when finished:

   ```bash
   docker compose down
   ```

Jellyfin config and cache live under `jellyfin/` locally and are gitignored. Media binaries are also gitignored — only the naming guide is tracked.

## Architecture (target)

```text
Browser (React app)
  |
  +-- Caddy (single origin)
        +-- /         -> MelFlix frontend
        +-- /jellyfin -> Jellyfin (:8096)
        +-- /api      -> extras API (Milestone 7)
```

Remote access later: Tailscale only — no open ports.

## Roadmap

| Milestone | Focus |
|-----------|--------|
| 0 | Environment and test library ← **you are here** |
| 1 | Vite/React scaffold and Jellyfin login |
| 2 | Library browsing (rows, posters, hero) |
| 3 | Detail pages |
| 4 | Video playback |
| 5 | Search and navigation polish |
| 6 | Mobile, PWA, Docker deploy |
| 7 | Couple features (watchlist, picker) |
| 8 | Stretch goals |

Full plan: [`docs/design.md`](docs/design.md) and [`docs/Melflix_Design_Document.pdf`](docs/Melflix_Design_Document.pdf).

## License / content

MelFlix is for personal use of media you own (home videos, ripped discs where legal, public-domain films). Do not commit copyrighted media into this repository.
