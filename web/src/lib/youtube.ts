import { YOUTUBE_CHANNELS, type YouTubeChannel } from './youtubeChannels'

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
}

function textOf(parent: Element, ns: string, localName: string): string | null {
  const node = parent.getElementsByTagNameNS(ns, localName)[0]
  return node?.textContent?.trim() || null
}

function parseFeedXml(xml: string, channel: YouTubeChannel): YouTubeVideo[] {
  const doc = new DOMParser().parseFromString(xml, 'application/xml')
  if (doc.querySelector('parsererror')) {
    throw new Error(`Could not parse feed for ${channel.name}.`)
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
      entry.getElementsByTagName('name')[0]?.textContent?.trim() || channel.name

    videos.push({
      id,
      title,
      publishedAt,
      thumbnailUrl,
      channelId: channel.id,
      channelName: authorName,
      description,
    })
  }

  return videos
}

export async function fetchChannelVideos(
  channel: YouTubeChannel,
  signal?: AbortSignal,
): Promise<YouTubeVideo[]> {
  const url = `${YOUTUBE_PROXY_BASE}/feeds/videos.xml?channel_id=${encodeURIComponent(channel.id)}`
  const res = await fetch(url, { signal })
  if (!res.ok) {
    throw new Error(`YouTube feed failed for ${channel.name} (${res.status}).`)
  }
  const xml = await res.text()
  return parseFeedXml(xml, channel)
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

export function youtubeWatchPath(videoId: string): string {
  return `/youtube/watch/${videoId}`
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

export { YOUTUBE_CHANNELS }
export type { YouTubeChannel }
