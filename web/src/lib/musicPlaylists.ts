/**
 * Genre playlists for the Music section (one YouTube playlist per genre row).
 * Playlist id is the `list=` value from a YouTube playlist URL, e.g.
 * https://www.youtube.com/playlist?list=PLxxxx → id `PLxxxx`
 *
 * Full lists (beyond Atom ~15) come from `web/src/data/musicCatalog.json`.
 * After adding videos on YouTube, run: `node scripts/sync-music-catalog.mjs`
 * (requires yt-dlp on PATH). Until synced, MelFlix falls back to Atom feeds.
 *
 * Search still finds artists by channel name, title, or tags in youtubeVideoTags.ts.
 */
export type YouTubePlaylist = {
  id: string
  name: string
}

export const MUSIC_PLAYLISTS: YouTubePlaylist[] = [
  { id: 'PLTo55QEbolXU', name: 'Deep House' },
  { id: 'PLJNEfLOZOyyw', name: 'House' },
  { id: 'PLUJAJbatkGzo', name: 'Tech House' },
  { id: 'PLZJ1agKCcjVM', name: 'Techno' },
  { id: 'PLXuopnHA-ioo', name: 'Electronic Pop' },
  { id: 'PLQnFvYbGIcTc', name: 'Big Room' },
  { id: 'PLQMWbyoWrerE', name: 'Trap' },
]

export function isPlaylistConfigured(playlist: YouTubePlaylist): boolean {
  return Boolean(playlist.id.trim())
}
