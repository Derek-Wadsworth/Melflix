import { catalogVideosForChannel } from './channelCatalog'
import { catalogVideosForPlaylist } from './musicCatalog'
import {
  MUSIC_PLAYLISTS,
  isPlaylistConfigured,
  type YouTubePlaylist,
} from './musicPlaylists'
import { YOUTUBE_CHANNELS, type YouTubeChannel } from './youtubeChannels'
import { tagsForVideo } from './youtubeVideoTags'

/** Same-origin proxy to YouTube (Vite / Caddy). Avoids browser CORS on Atom feeds. */
export const YOUTUBE_PROXY_BASE = (import.meta.env.VITE_YOUTUBE_PROXY_BASE as string) || '/yt'

const YT_NS = 'http://www.youtube.com/xml/schemas/2015'
const MEDIA_NS = 'http://search.yahoo.com/mrss/'

export type YouTubeVideo = {
  id: string
  title: string
  publishedAt: string
  thumbnailUrl: string
  channelId: string
  channelName: string
  description?: string
  /** From catalog / Atom media:statistics views when present. */
  viewCount: number
  /** Manual genre/vibe tags from youtubeVideoTags.ts */
  tags: string[]
}

type FeedSource = {
  id: string
  name: string
}

function textOf(parent: Element, ns: string, localName: string): string | null {
  const node = parent.getElementsByTagNameNS(ns, localName)[0]
  return node?.textContent?.trim() || null
}

function parseFeedXml(xml: string, source: FeedSource): YouTubeVideo[] {
  const doc = new DOMParser().parseFromString(xml, 'application/xml')
  if (doc.querySelector('parsererror')) {
    throw new Error(`Could not parse feed for ${source.name}.`)
  }

  const entries = [...doc.getElementsByTagName('entry')]
  const videos: YouTubeVideo[] = []

  for (const entry of entries) {
    const id =
      textOf(entry, YT_NS, 'videoId') ??
      entry.querySelector('id')?.textContent?.replace(/^.*:video:/, '') ??
      null
    if (!id) continue

    const title = entry.getElementsByTagName('title')[0]?.textContent?.trim() || 'Untitled'
    const publishedAt = entry.getElementsByTagName('published')[0]?.textContent?.trim() || ''
    const thumbAttr = entry
      .getElementsByTagNameNS(MEDIA_NS, 'thumbnail')[0]
      ?.getAttribute('url')
    const thumbnailUrl = thumbAttr || `https://i.ytimg.com/vi/${id}/hqdefault.jpg`
    const description = textOf(entry, MEDIA_NS, 'description') ?? undefined
    const authorName =
      entry.getElementsByTagName('name')[0]?.textContent?.trim() || source.name
    const channelId = textOf(entry, YT_NS, 'channelId') ?? source.id
    const viewsAttr = entry
      .getElementsByTagNameNS(MEDIA_NS, 'statistics')[0]
      ?.getAttribute('views')
    const viewCount = viewsAttr ? Number(viewsAttr) : 0

    videos.push({
      id,
      title,
      publishedAt,
      thumbnailUrl,
      channelId,
      channelName: authorName,
      description,
      viewCount: Number.isFinite(viewCount) ? viewCount : 0,
      tags: tagsForVideo(id),
    })
  }

  return videos
}

async function sleep(ms: number) {
  await new Promise((resolve) => setTimeout(resolve, ms))
}

async function fetchFeedVideos(
  query: { channel_id: string } | { playlist_id: string },
  source: FeedSource,
  signal?: AbortSignal,
): Promise<YouTubeVideo[]> {
  const params = new URLSearchParams(query)
  // Bust intermediary caches: YouTube playlist Atom feeds can lag the website UI.
  params.set('_ts', String(Date.now()))
  const url = `${YOUTUBE_PROXY_BASE}/feeds/videos.xml?${params}`
  const maxAttempts = 3
  let res: Response | undefined
  let lastError: unknown

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      res = await fetch(url, { signal, cache: 'no-store' })
    } catch (err) {
      lastError = err
      if (signal?.aborted) throw err
      if (attempt < maxAttempts) {
        await sleep(250 * attempt)
        continue
      }
      throw err
    }

    if (res.ok) break
    if ((res.status === 503 || res.status === 429) && attempt < maxAttempts) {
      await sleep(350 * attempt)
      continue
    }
    throw new Error(`YouTube feed failed for ${source.name} (${res.status}).`)
  }

  if (!res?.ok) {
    throw lastError instanceof Error
      ? lastError
      : new Error(`YouTube feed failed for ${source.name}.`)
  }
  const xml = await res.text()
  return parseFeedXml(xml, source)
}

export async function fetchChannelVideos(
  channel: YouTubeChannel,
  signal?: AbortSignal,
): Promise<YouTubeVideo[]> {
  const fromCatalog = catalogVideosForChannel(channel)
  if (fromCatalog) return fromCatalog
  return fetchFeedVideos({ channel_id: channel.id }, channel, signal)
}

/**
 * Music genre row: prefer local yt-dlp catalog (full playlist), else Atom (~15).
 * Re-sync with: `node scripts/sync-music-catalog.mjs`
 */
export async function fetchPlaylistVideos(
  playlist: YouTubePlaylist,
  signal?: AbortSignal,
): Promise<YouTubeVideo[]> {
  const fromCatalog = catalogVideosForPlaylist(playlist)
  const videos =
    fromCatalog ??
    (await fetchFeedVideos({ playlist_id: playlist.id }, playlist, signal))
  // Sort by views when we have them (Atom / rich sync). Flat yt-dlp catalogs
  // often omit view_count — keep playlist order instead of a no-op zero sort.
  if (!videos.some((v) => v.viewCount > 0)) return videos
  return [...videos].sort((a, b) => b.viewCount - a.viewCount)
}

export async function fetchAllChannelVideos(
  signal?: AbortSignal,
): Promise<{ channel: YouTubeChannel; videos: YouTubeVideo[] }[]> {
  const results = await Promise.all(
    YOUTUBE_CHANNELS.map(async (channel) => {
      const videos = await fetchChannelVideos(channel, signal)
      return { channel, videos }
    }),
  )
  return results
}

export async function fetchAllPlaylistVideos(
  signal?: AbortSignal,
): Promise<{ playlist: YouTubePlaylist; videos: YouTubeVideo[] }[]> {
  const configured = MUSIC_PLAYLISTS.filter(isPlaylistConfigured)
  const results = await Promise.all(
    configured.map(async (playlist) => {
      const videos = await fetchPlaylistVideos(playlist, signal)
      return { playlist, videos }
    }),
  )
  return results
}

function flattenVideos(
  batches: { videos: YouTubeVideo[] }[],
): YouTubeVideo[] {
  const byId = new Map<string, YouTubeVideo>()
  for (const { videos } of batches) {
    for (const video of videos) byId.set(video.id, video)
  }
  return [...byId.values()]
}

/** Curated YouTube-section channel uploads only. */
export async function fetchChannelCatalog(signal?: AbortSignal): Promise<YouTubeVideo[]> {
  return flattenVideos(await fetchAllChannelVideos(signal))
}

/** Music-section genre playlist videos only. */
export async function fetchMusicCatalog(signal?: AbortSignal): Promise<YouTubeVideo[]> {
  return flattenVideos(await fetchAllPlaylistVideos(signal))
}

/** Channel + music feeds — used to resolve watch-page titles on refresh. */
export async function fetchYoutubeCatalog(signal?: AbortSignal): Promise<YouTubeVideo[]> {
  const [channels, playlists] = await Promise.all([
    fetchAllChannelVideos(signal),
    fetchAllPlaylistVideos(signal),
  ])
  return flattenVideos([...channels, ...playlists])
}

export type SearchMediaScope = 'all' | 'youtube' | 'music'

/** Which catalog search should use on a given route (list pages only). */
export function searchScopeFromPath(pathname: string): SearchMediaScope {
  if (pathname === '/music' || pathname.startsWith('/music/')) return 'music'
  if (pathname === '/youtube') return 'youtube'
  return 'all'
}

export function parseSearchScope(value: string | null): SearchMediaScope {
  if (value === 'youtube' || value === 'music') return value
  return 'all'
}

/** Match title, channel name, or manual tags (case-insensitive substring). */
export function searchYoutubeVideos(
  videos: YouTubeVideo[],
  searchTerm: string,
  limit = 24,
): YouTubeVideo[] {
  const q = searchTerm.trim().toLowerCase()
  if (!q) return []

  const matches: YouTubeVideo[] = []
  for (const video of videos) {
    const haystack = [
      video.title,
      video.channelName,
      ...(video.tags ?? []),
      video.description ?? '',
    ]
      .join('\n')
      .toLowerCase()
    if (!haystack.includes(q)) continue
    matches.push(video)
    if (matches.length >= limit) break
  }
  return matches
}

export function youtubeWatchPath(videoId: string): string {
  return `/youtube/watch/${videoId}`
}

/**
 * Soft cap for Music hero titles. Longer live-set names blow out the billboard;
 * ~60 chars fits ~2 lines at the hero type size on common desktop widths.
 */
export const MUSIC_HERO_TITLE_MAX = 60

export function pickRandomMusicHero(videos: YouTubeVideo[]): YouTubeVideo | undefined {
  if (videos.length === 0) return undefined
  const short = videos.filter((video) => video.title.trim().length <= MUSIC_HERO_TITLE_MAX)
  const pool = short.length > 0 ? short : videos
  return pool[Math.floor(Math.random() * pool.length)]
}

/** Display truncate for hero / dense UI (full title still used on the watch page). */
export function truncateYoutubeTitle(title: string, max = MUSIC_HERO_TITLE_MAX): string {
  const trimmed = title.trim()
  if (trimmed.length <= max) return trimmed
  return `${trimmed.slice(0, Math.max(0, max - 1)).trimEnd()}…`
}

export function formatPublishedDate(iso: string): string | null {
  if (!iso) return null
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return null
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

export { MUSIC_PLAYLISTS, isPlaylistConfigured, YOUTUBE_CHANNELS }
export type { YouTubeChannel, YouTubePlaylist }
