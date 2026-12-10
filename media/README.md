# Test media library

Put real video files here for Milestone 0. **Binaries are gitignored** — only this guide is tracked.

## Jellyfin naming convention

```text
media/
  Movies/
    Big Buck Bunny (2008)/
      Big Buck Bunny (2008).mp4
    Sintel (2010)/
      Sintel (2010).mkv
    Nosferatu (1922)/
      Nosferatu (1922).mp4
  Shows/
    Example Show/
      Season 01/
        Example Show S01E01.mp4
  Home Videos/
    2024-06-Picnic/
      picnic-001.mp4
```

Match the folder name and file name (including year) for movies so Jellyfin can pick up metadata cleanly.

## Suggested starter set

| Title | Why | Where to get it |
|-------|-----|-----------------|
| Big Buck Bunny | Short, widely available MP4 | [blender.org/about/projects](https://www.blender.org/about/projects/) / Internet Archive |
| Sintel | Good MKV / codec variety | Blender open movies |
| 1–2 public-domain films | Real “movie” length for UI testing | Internet Archive |
| A few home videos | Personal library shape | Your own files |

Aim for at least one **MP4** and one **MKV** so Milestone 4 can exercise direct play vs. transcode. Add an HEVC file when you are ready to stress the player.

## Library setup in Jellyfin

1. Start Compose from the repo root (`docker compose up -d`).
2. In the wizard / dashboard, add libraries that point at `/media/Movies`, `/media/Shows`, and `/media/Home Videos` (or a single `/media` library if you prefer).
3. Scan, then confirm both user accounts can play every file in Jellyfin’s web UI.

## Notes

- Keep irreplaceable home videos backed up offsite; this folder is a working library, not the only copy.
- Do not commit copyrighted media to git.
