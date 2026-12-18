# MelFlix: Design Document

Working title. A personal streaming platform for Melissa, built on Jellyfin.

## 1. Overview

MelFlix is a custom Netflix-style web app for watching media we own. Jellyfin runs as the backend and handles scanning, metadata, transcoding, accounts and playback tracking. The custom React frontend is the product: a hand-designed browsing and playback experience, plus a few extras that only make sense for two people (a shared watchlist, a movie-night picker).

## 2. Goals and non-goals

### Goals

- Browse a library as posters, rows and detail pages, with a polished Netflix-like feel
- Play video reliably in the browser, with resume, subtitles and audio track selection
- Work well on a laptop and a phone (installable as a PWA)
- Include features unique to the two of us
- Cost nothing beyond hardware we already have

### Non-goals (for now)

- Native TV apps (Jellyfin’s official apps cover this if needed)
- Sourcing content: the library is files we own (home videos, ripped discs, public domain films)
- Multi-user scaling, public sign-ups or monetization
- Recommendation algorithms

## 3. Users

Two people: me (admin) and Melissa. Each has a Jellyfin account with separate watch history. Shared features sit in my own small database.

## 4. Architecture

```text
Browser (React app)
  |
  +-- Caddy reverse proxy (single origin, avoids CORS)
        +-- /         -> MelFlix frontend (static build)
        +-- /jellyfin -> Jellyfin server (:8096)
        +-- /api      -> MelFlix extras API (watch-together; Milestone 7 shared extras later)
        +-- /previews -> 15s movie and show hover/hero MP4s

Jellyfin server -> media folder on local drive
Extras API      -> SQLite file
```

- Jellyfin owns media, metadata, users, streaming and progress tracking.
- Frontend talks to Jellyfin directly through `@jellyfin/sdk`.
- Extras API (added later) stores only what Jellyfin can’t: shared watchlist, picks, notes.
- Deployment: Docker Compose on one machine, Tailscale for remote access.

## 5. Tech stack

| Layer | Choice | Why |
|-------|--------|-----|
| Frontend | React + TypeScript + Vite | Existing experience, fast dev loop |
| Styling | Tailwind CSS | Quick poster grids, carousels, hero banners |
| Data fetching | TanStack Query | Caching and loading states for API data |
| Routing | React Router | Home, detail, player, search |
| Jellyfin client | `@jellyfin/sdk` | Typed API calls, URL builders |
| Playback | hls.js plus native `<video>` | HLS transcodes and direct play |
| Extras backend | Node + Fastify (or FastAPI) | Small, optional |
| Database | SQLite | One file, enough for two users |
| Infra | Docker Compose, Caddy, Tailscale | Simple, portable, secure remote access |

## 6. Key Jellyfin API usage

- **Auth:** authenticate by name to receive an access token; store it and send it with every request
- **Library:** list views, fetch items by type, genre, recently added, and “Resume” items for continue watching
- **Images:** poster, backdrop and thumbnail URLs built by the SDK
- **Playback:** request playback info for an item to decide direct play vs. transcode, then use the returned stream URL
- **Progress:** report playback start, progress and stop so resume and watch history stay accurate
- **Search:** item search with a query term

The server’s Swagger page (`/api-docs/swagger`) is the reference during development.

## 7. Data model for custom extras

SQLite, only needed from Milestone 7.

- `watchlist_items`: id, jellyfin_item_id, added_by, added_at, note
- `picks`: id, jellyfin_item_id, picked_at, chosen_by (random, me, Melissa)
- `reactions`: id, jellyfin_item_id, user, rating, comment, created_at

Jellyfin item IDs are the join key, so no media data is duplicated.

## 8. Milestones

### Milestone 0: Environment and test library

**Goal:** a working Jellyfin server with real files to build against.

- Install Jellyfin (Docker or native) on the dev machine
- Create a media folder with a handful of files: a few home videos, Big Buck Bunny, Sintel, and one or two public domain films from the Internet Archive
- Use Jellyfin’s naming convention (`Movies/Name (Year)/Name (Year).mkv`)
- Create two user accounts (me and Melissa)
- Scan the library and confirm playback in Jellyfin’s own web UI

**Done when:** both accounts can play every test file in Jellyfin’s default UI.

### Milestone 1: Project scaffold and login

**Goal:** the app can authenticate against Jellyfin.

- Create the Vite + React + TypeScript project with Tailwind, React Router and TanStack Query
- Install `@jellyfin/sdk` and set up a shared API client
- Build the login page and persist the token; add a protected-route wrapper and logout
- Configure the dev proxy (or Caddy) so the app and Jellyfin share an origin

**Done when:** logging in as either user lands on an empty home page, and a refresh keeps the session.

### Milestone 2: Library browsing

**Goal:** the home screen looks like a streaming service.

- Home page with rows: Continue Watching, Recently Added, Movies, Shows, Home Videos
- Poster card component with hover and focus states
- Horizontal scrolling carousels
- Hero banner featuring a random or latest title
- Library grid page with sorting and genre filters
- Loading skeletons and error states

**Done when:** the full test library is browsable with correct posters and titles.

### Milestone 3: Detail pages

**Goal:** every title has a page worth visiting.

- Backdrop, poster, synopsis, year, runtime, rating and cast
- Play and Resume buttons
- For shows: season selector and episode list with watched indicators
- “More like this” row using Jellyfin’s similar-items endpoint

**Done when:** every movie and episode in the library has a complete detail page.

### Milestone 4: Video playback

**Goal:** reliable playback, which is the most technically demanding milestone.

- Player page with custom controls: play/pause, seek bar, volume, fullscreen, keyboard shortcuts
- Request playback info and choose direct play vs. HLS transcode
- Integrate hls.js, with native fallback where supported
- Subtitle selection (external and embedded) and audio track selection
- Report start, progress (every 10 seconds or so) and stop to Jellyfin
- Resume from last position; “Next episode” for shows

**Done when:** MP4, MKV and HEVC test files all play, resume works across sessions, and progress shows up in Continue Watching.

### Milestone 5: Search and navigation polish

**Goal:** finding things is quick.

- Search bar with debounced results
- Navigation bar, breadcrumbs and a consistent layout
- Favorites toggle per user
- Mark watched/unwatched

**Done when:** a title can be found and started in under a few seconds from anywhere in the app.

### Milestone 6: Mobile, PWA and deployment

**Goal:** Melissa can actually use it on her phone.

- Responsive layouts and touch-friendly controls
- PWA manifest, icons and installability
- Docker Compose file running Jellyfin, Caddy and the built frontend
- Tailscale set up for remote access
- Backup routine for Jellyfin’s config and the SQLite file; backup copy of the media drive

**Done when:** Melissa can install the app on her phone and stream over Tailscale away from home.

### Milestone 7: Couple features (extras backend)

**Goal:** the parts that make it ours.

- Fastify (or FastAPI) service with SQLite, authenticated by validating the Jellyfin token
- Shared watchlist with “added by” and notes
- Movie-night picker: random pick from the watchlist, with filters (runtime, genre, unwatched)
- Ratings and short comments after watching
- Optional: a “date night” page with a countdown and tonight’s pick

**Done when:** both of us can add to a shared list and spin the picker from the home page.

### Milestone 8: Personalization and stretch goals

Pick whichever sounds fun.

- Custom theme, logo and inside jokes in the UI copy
- Home-video timeline (“On this day”)
- TMDb integration for trailers and “where to stream” for titles we don’t own
- Watch-together sync (shared playback state over WebSockets)
- Chromecast support

## 9. Risks and mitigations

| Risk | Mitigation |
|------|------------|
| Browser can’t play certain codecs or containers | Rely on Jellyfin transcoding; test early with MKV and HEVC files in Milestone 4 |
| CORS and auth headaches | Serve everything behind one origin through Caddy or the dev proxy |
| Slow transcoding on weak hardware | Prefer direct play, enable hardware acceleration if available, keep test files modest |
| Jellyfin API changes between versions | Pin the server version in Docker; regenerate the SDK types when upgrading |
| Exposing the server to the internet | Use Tailscale only; no open ports |
| Data loss | Back up config, database and an extra copy of the media; keep irreplaceable home videos offsite |
| Scope creep | Finish Milestones 0 to 6 before starting any couple features |

## 10. Rough timeline

Assuming evenings and weekends: a usable version (through Milestone 4) is realistic in about 6 to 8 weekends.

| Milestone | Estimate |
|-----------|----------|
| 0: Environment | 1 evening |
| 1: Scaffold and login | 1 weekend |
| 2: Library browsing | 1 to 2 weekends |
| 3: Detail pages | 1 weekend |
| 4: Playback | 2 to 3 weekends |
| 5: Search and polish | 1 weekend |
| 6: Mobile, PWA, deploy | 1 to 2 weekends |
| 7: Couple features | 2 weekends |

## 11. Open questions

- Final project name
- Which machine will host the server long term (old PC, mini PC, NAS)?
- How large will the library be, and does it need a second drive for backups?
- Does Melissa mainly watch on a laptop, phone or TV? That decides how much to invest in Milestone 6 vs. relying on Jellyfin’s TV apps.
- Is ripping discs part of the plan, and is it legal where we live?
