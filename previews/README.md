# Movie and show hover / hero previews

Short **MP4 clips** MelFlix plays on movie and TV show hover cards and the home hero. They are **not** in git. YouTube has its own preview path later.

## Spec

| Rule | Value |
|------|--------|
| Titles | Movies and TV shows (not individual episode cards) |
| Length | 15 seconds |
| Audio | Yes (AAC stereo) |
| Container | `.mp4` (H.264 + AAC, `+faststart`) |
| Resolution | Same as the source movie (do not scale) |
| Start (movies) | Somewhere in the **first 20 minutes** (stable per item id) |
| Start (shows) | **2-12 minutes** into the first episode (stable per series id) |
| Show source | Season 1 Episode 1 (specials skipped; lowest-numbered episode if E01 is missing) |
| Filename | `{jellyfin-item-id}.mp4` (the 32-character id from Jellyfin; for shows, the **series** id) |
| Playback | Play once, then return to artwork; do not loop |

Browser URL: `/previews/{itemId}.mp4` (Vite in dev, Caddy in Compose).

## One-shot generate (all movies and shows missing a clip)

From the **repo root**, with Jellyfin running and [ffmpeg](https://ffmpeg.org/) available:

1. In Jellyfin Dashboard → API Keys, create a key (or sign in and copy a session token).
2. Put it in `.env` as `JELLYFIN_API_KEY=...` (never commit `.env`).
3. Install ffmpeg (`winget install Gyan.FFmpeg`). If `ffmpeg -version` still fails in PowerShell, the script will look under WinGet Packages and Jellyfin’s install; or set `FFMPEG_PATH` in `.env` to the full path of `ffmpeg.exe`.
4. Run:

```powershell
node scripts/generate-movie-previews.mjs
```

Flags:

```text
--force          Rebuild clips that already exist
--item <id>      Only this movie or show (use the series id for a show)
--dry-run        Print ffmpeg commands, do not encode
```

The script:

1. Lists movies and shows from Jellyfin (`JELLYFIN_URL`, default `http://localhost:8096`).
2. For a show, finds its first episode (S01E01) via `/Shows/{seriesId}/Episodes`.
3. Maps container paths `/media/...` → `MELFLIX_MEDIA_PATH` (default `./media`).
4. Picks a start time from a hash of the item id: movies inside `[0, min(20 min, runtime − 15s)]`, shows inside `[2 min, 12 min]`.
5. Writes `previews/{itemId}.mp4` (series id for shows) at **source width × height**, 15s, with audio.

Re-run whenever you add movies or shows; existing files are skipped unless `--force`. Dual-audio files use the first audio track unless the title is listed in `scripts/preview-audio.json` (exact Jellyfin title → language code such as `jpn` or `chi`); then the matching track is used. To change a clip's language, edit that file and rebuild with `--force --item <id>`. There are no burned-in subtitles.

## Manual ffmpeg (one title)

If you already know the item id and file path:

```powershell
ffmpeg -y -ss 180 -i "media\Movies\Example (2020)\Example (2020).mkv" -t 15 -map 0:v:0 -map 0:a:0? -c:v libx264 -crf 18 -preset fast -c:a aac -b:a 192k -ac 2 -movflags +faststart "previews\ITEMID.mp4"
```

`-ss` is the start in seconds (keep it `< 1200`). Omit scaling filters so resolution stays native. `0:a:0?` is optional if the file has no audio.

## After generating

No frontend rebuild is required. Refresh MelFlix; hover a movie or show, or load Home. Missing files fail closed (artwork only).
