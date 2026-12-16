import catalog from '../data/channelCatalog.json'
import type { YouTubeChannel } from './youtubeChannels'
import { tagsForVideo } from './youtubeVideoTags'

export type ChannelCatalogVideo = {
  id: string
  title: string
  publishedAt: string
  thumbnailUrl: string
  channelId: string
  channelName: string
  description?: string
  viewCount: number
}

export type ChannelCatalogEntry = {
  id: string
  name: string
  syncedAt?: string
  videos: ChannelCatalogVideo[]
}

export type ChannelCatalog = {
  generatedAt: string
  generator?: string
  channels: ChannelCatalogEntry[]
}

type CatalogYouTubeVideo = ChannelCatalogVideo & { tags: string[] }

const channelCatalog = catalog as ChannelCatalog

/** Synced yt-dlp snapshot of curated channel uploads. */
export function catalogVideosForChannel(
  channel: YouTubeChannel,
): CatalogYouTubeVideo[] | null {
  const entry = channelCatalog.channels.find((c) => c.id === channel.id)
  if (!entry?.videos?.length) return null

  return entry.videos.map((video) => ({
    id: video.id,
    title: video.title,
    publishedAt: video.publishedAt || '',
    thumbnailUrl: `https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`,
    channelId: video.channelId || channel.id,
    channelName: video.channelName || channel.name,
    description: video.description,
    viewCount: Number.isFinite(video.viewCount) ? video.viewCount : 0,
    tags: tagsForVideo(video.id),
  }))
}
