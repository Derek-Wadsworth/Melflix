import catalog from '../data/musicCatalog.json'
import type { YouTubePlaylist } from './musicPlaylists'
import { tagsForVideo } from './youtubeVideoTags'

export type MusicCatalogVideo = {
  id: string
  title: string
  publishedAt: string
  thumbnailUrl: string
  channelId: string
  channelName: string
  description?: string
  viewCount: number
}

export type MusicCatalogPlaylist = {
  id: string
  name: string
  syncedAt?: string
  videos: MusicCatalogVideo[]
}

export type MusicCatalog = {
  generatedAt: string
  generator?: string
  playlists: MusicCatalogPlaylist[]
}

/** Shape matches YouTubeVideo in youtube.ts (kept local to avoid import cycles). */
type CatalogYouTubeVideo = MusicCatalogVideo & { tags: string[] }

const musicCatalog = catalog as MusicCatalog

/** Synced yt-dlp snapshot (full playlists). Empty until `node scripts/sync-music-catalog.mjs`. */
export function getMusicCatalog(): MusicCatalog {
  return musicCatalog
}

export function catalogVideosForPlaylist(
  playlist: YouTubePlaylist,
): CatalogYouTubeVideo[] | null {
  const entry = musicCatalog.playlists.find((p) => p.id === playlist.id)
  if (!entry?.videos?.length) return null

  return entry.videos.map((video) => ({
    id: video.id,
    title: video.title,
    publishedAt: video.publishedAt || '',
    // Prefer stable CDN thumbs — synced sqp/rs URLs expire.
    thumbnailUrl: `https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`,
    channelId: video.channelId || playlist.id,
    channelName: video.channelName || playlist.name,
    description: video.description,
    viewCount: Number.isFinite(video.viewCount) ? video.viewCount : 0,
    tags: tagsForVideo(video.id),
  }))
}
