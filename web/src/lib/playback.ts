import { getMediaInfoApi } from '@jellyfin/sdk/lib/utils/api/media-info-api'
import { getMediaSegmentsApi } from '@jellyfin/sdk/lib/utils/api/media-segments-api'
import { getPlaystateApi } from '@jellyfin/sdk/lib/utils/api/playstate-api'
import { MediaSegmentType } from '@jellyfin/sdk/lib/generated-client/models/media-segment-type'
import { MediaStreamProtocol } from '@jellyfin/sdk/lib/generated-client/models/media-stream-protocol'
import { MediaStreamType } from '@jellyfin/sdk/lib/generated-client/models/media-stream-type'
import { PlayMethod } from '@jellyfin/sdk/lib/generated-client/models/play-method'
import { SubtitleDeliveryMethod } from '@jellyfin/sdk/lib/generated-client/models/subtitle-delivery-method'
import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto'
import type { MediaSourceInfo } from '@jellyfin/sdk/lib/generated-client/models/media-source-info'
import type { MediaStream } from '@jellyfin/sdk/lib/generated-client/models/media-stream'
import { getMelFlixDeviceProfile } from './deviceProfile'
import { getDeviceId } from './session'
import { JELLYFIN_BASE_PATH, getJellyfinApi } from './jellyfin'

export type StreamTrack = {
  index: number
  label: string
}

export type PlayMethodKind = 'DirectPlay' | 'DirectStream' | 'Transcode'

export type ResolvedPlayback = {
  url: string
  method: PlayMethodKind
  isHls: boolean
  playSessionId: string
  mediaSourceId: string
  mediaSource: MediaSourceInfo
  audioTracks: StreamTrack[]
  subtitleTracks: StreamTrack[]
  audioStreamIndex: number
  subtitleStreamIndex: number
  startPositionTicks: number
  runTimeTicks?: number
}

function withApiKey(url: string): string {
  const api = getJellyfinApi()
  const resolved = new URL(url, window.location.origin)
  if (api.accessToken && !resolved.searchParams.has('api_key')) {
    resolved.searchParams.set('api_key', api.accessToken)
  }
  return `${resolved.pathname}${resolved.search}`
}

function jellyfinPath(path: string): string {
  if (path.startsWith('http')) return withApiKey(path)
  const normalized = path.startsWith('/') ? path : `/${path}`
  // TranscodingUrl is already rooted at the Jellyfin server (/Videos/...),
  // which is mounted under our same-origin /jellyfin proxy.
  if (normalized.startsWith(JELLYFIN_BASE_PATH)) return withApiKey(normalized)
  return withApiKey(`${JELLYFIN_BASE_PATH}${normalized}`)
}

function trackLabel(stream: MediaStream, fallback: string): string {
  return stream.DisplayTitle || stream.Language || stream.Codec || fallback
}

function listTracks(source: MediaSourceInfo): {
  audioTracks: StreamTrack[]
  subtitleTracks: StreamTrack[]
} {
  const streams = source.MediaStreams ?? []
  const audioTracks = streams
    .filter((stream) => stream.Type === MediaStreamType.Audio && stream.Index != null)
    .map((stream) => ({
      index: stream.Index!,
      label: trackLabel(stream, `Audio ${stream.Index}`),
    }))

  const subtitleTracks: StreamTrack[] = [
    { index: -1, label: 'Off' },
    ...streams
      .filter((stream) => stream.Type === MediaStreamType.Subtitle && stream.Index != null)
      .map((stream) => ({
        index: stream.Index!,
        label: trackLabel(stream, `Subtitle ${stream.Index}`),
      })),
  ]

  return { audioTracks, subtitleTracks }
}

function buildDirectPlayUrl(
  itemId: string,
  source: MediaSourceInfo,
  playSessionId: string,
): string {
  const api = getJellyfinApi()
  const container = (source.Container ?? 'mkv').split(',')[0]?.trim() || 'mkv'
  const params = new URLSearchParams({
    Static: 'true',
    MediaSourceId: source.Id ?? itemId,
    PlaySessionId: playSessionId,
    DeviceId: getDeviceId(),
  })
  if (source.ETag) params.set('Tag', source.ETag)
  if (api.accessToken) params.set('api_key', api.accessToken)
  return `${JELLYFIN_BASE_PATH}/Videos/${itemId}/stream.${container}?${params.toString()}`
}

/**
 * Jellyfin sometimes still bakes DefaultSubtitleStreamIndex into HLS even when
 * PlaybackInfo was requested with SubtitleStreamIndex=-1. Force -1 on the URL.
 */
function withForcedSubtitleIndex(url: string, subtitleStreamIndex: number): string {
  const resolved = new URL(url, window.location.origin)
  resolved.searchParams.set('SubtitleStreamIndex', String(subtitleStreamIndex))
  return `${resolved.pathname}${resolved.search}`
}

function chooseStream(
  itemId: string,
  source: MediaSourceInfo,
  playSessionId: string,
  subtitleStreamIndex = -1,
): { url: string; method: PlayMethodKind; isHls: boolean } {
  // Prefer Jellyfin-prepared stream URLs (HLS/remux) before raw direct play.
  // MKV direct play is a common source of silent video in Chrome/Edge.
  if (source.TranscodingUrl) {
    const url = withForcedSubtitleIndex(
      jellyfinPath(source.TranscodingUrl),
      subtitleStreamIndex,
    )
    const isHls =
      url.includes('.m3u8') ||
      source.TranscodingSubProtocol === MediaStreamProtocol.Hls ||
      (source.TranscodingContainer ?? '').toLowerCase().includes('ts')
    return {
      url,
      method: source.SupportsDirectStream ? 'DirectStream' : 'Transcode',
      isHls,
    }
  }

  if (source.SupportsDirectPlay) {
    return {
      url: buildDirectPlayUrl(itemId, source, playSessionId),
      method: 'DirectPlay',
      isHls: false,
    }
  }

  // Last resort: static stream
  return {
    url: buildDirectPlayUrl(itemId, source, playSessionId),
    method: 'DirectPlay',
    isHls: false,
  }
}

/** Build a same-origin VTT URL Jellyfin can serve for a subtitle stream index. */
export function buildSubtitleVttUrl(
  itemId: string,
  mediaSourceId: string,
  index: number,
): string {
  const api = getJellyfinApi()
  const params = new URLSearchParams()
  if (api.accessToken) params.set('api_key', api.accessToken)
  // Use /0/ start ticks path — more compatible across Jellyfin versions.
  return `${JELLYFIN_BASE_PATH}/Videos/${itemId}/${mediaSourceId}/Subtitles/${index}/0/Stream.vtt?${params.toString()}`
}

const TEXT_SUBTITLE_CODECS = [
  'subrip',
  'srt',
  'ass',
  'ssa',
  'vtt',
  'webvtt',
  'mov_text',
  'ttml',
  'text',
  'microdvd',
  'mpl2',
  'sami',
  'realtext',
]

/** True when the browser cannot overlay this track (needs burn-in). */
export function isImageSubtitleStream(stream: MediaStream): boolean {
  if (stream.Type !== MediaStreamType.Subtitle) return false
  if (stream.IsTextSubtitleStream) return false
  if (stream.DeliveryMethod === SubtitleDeliveryMethod.External) return false

  const codec = (stream.Codec ?? '').toLowerCase()
  // Never burn in known text codecs — even if Jellyfin mis-flags DeliveryMethod.
  if (TEXT_SUBTITLE_CODECS.some((c) => codec.includes(c))) return false

  if (
    codec.includes('pgs') ||
    codec.includes('dvd') ||
    codec.includes('vobsub') ||
    codec.includes('xsub')
  ) {
    return true
  }

  // Unknown non-text: burn-in only when Jellyfin says Encode.
  return stream.DeliveryMethod === SubtitleDeliveryMethod.Encode
}

/** Resolve a subtitle stream from the item (MediaSources / MediaStreams) before PlaybackInfo. */
function findSubtitleOnItem(
  item: BaseItemDto,
  index: number,
): MediaStream | undefined {
  for (const source of item.MediaSources ?? []) {
    const hit = findSubtitleStream(source, index)
    if (hit) return hit
  }
  return (item.MediaStreams ?? []).find(
    (stream) =>
      stream.Type === MediaStreamType.Subtitle && stream.Index === index,
  )
}

export function findSubtitleStream(
  source: MediaSourceInfo,
  index: number,
): MediaStream | undefined {
  return (source.MediaStreams ?? []).find(
    (stream) =>
      stream.Type === MediaStreamType.Subtitle && stream.Index === index,
  )
}

/** Overlay tracks MelFlix can show/hide without restarting video (text/VTT only). */
export function getOverlaySubtitleTracks(
  itemId: string,
  source: MediaSourceInfo,
): Array<{
  index: number
  label: string
  src: string
  language?: string
}> {
  const mediaSourceId = source.Id
  if (!mediaSourceId) return []

  return (source.MediaStreams ?? [])
    .filter(
      (stream) =>
        stream.Type === MediaStreamType.Subtitle &&
        stream.Index != null &&
        !isImageSubtitleStream(stream),
    )
    .map((stream) => ({
      index: stream.Index!,
      label: trackLabel(stream, `Subtitle ${stream.Index}`),
      // Browsers only parse VTT/TTML in <track> — never use raw .subrip DeliveryUrl.
      src: buildSubtitleVttUrl(itemId, mediaSourceId, stream.Index!),
      language: stream.Language ?? undefined,
    }))
}

export async function resolvePlayback(
  userId: string,
  item: BaseItemDto,
  options: {
    audioStreamIndex?: number
    /** -1 = none. Image/PGS tracks require burn-in via a new stream. */
    subtitleStreamIndex?: number
    startPositionTicks?: number
  } = {},
): Promise<ResolvedPlayback> {
  const itemId = item.Id
  if (!itemId) throw new Error('Item is missing an id.')

  const deviceProfile = getMelFlixDeviceProfile()
  const resumeTicks = item.UserData?.PlaybackPositionTicks ?? 0
  const runtime = item.RunTimeTicks ?? 0
  const nearEnd = runtime > 0 && resumeTicks / runtime > 0.95
  const startPositionTicks =
    options.startPositionTicks ?? (resumeTicks > 0 && !nearEnd ? resumeTicks : 0)
  const subtitleStreamIndex = options.subtitleStreamIndex ?? -1
  // Only image/PGS tracks need burn-in. Text (SUBRIP/ASS/…) uses VTT overlays
  // so toggling must not restart the stream.
  const selectedSub =
    subtitleStreamIndex >= 0
      ? findSubtitleOnItem(item, subtitleStreamIndex)
      : undefined
  const burnIn =
    selectedSub != null ? isImageSubtitleStream(selectedSub) : false

  const { data } = await getMediaInfoApi(getJellyfinApi()).getPostedPlaybackInfo({
    itemId,
    userId,
    startTimeTicks: startPositionTicks || undefined,
    audioStreamIndex: options.audioStreamIndex,
    // Don't ask Jellyfin to embed text subs in the stream — MelFlix overlays them.
    subtitleStreamIndex: burnIn ? subtitleStreamIndex : -1,
    maxStreamingBitrate: 120_000_000,
    enableDirectPlay: !burnIn,
    enableDirectStream: true,
    enableTranscoding: true,
    autoOpenLiveStream: true,
    playbackInfoDto: {
      UserId: userId,
      DeviceProfile: deviceProfile,
      MaxStreamingBitrate: 120_000_000,
      StartTimeTicks: startPositionTicks || undefined,
      AudioStreamIndex: options.audioStreamIndex,
      SubtitleStreamIndex: burnIn ? subtitleStreamIndex : -1,
      EnableDirectPlay: !burnIn,
      EnableDirectStream: true,
      EnableTranscoding: true,
      AllowVideoStreamCopy: true,
      AllowAudioStreamCopy: true,
      AutoOpenLiveStream: true,
      AlwaysBurnInSubtitleWhenTranscoding: burnIn,
    },
  })

  if (data.ErrorCode) {
    throw new Error(`Playback info error: ${data.ErrorCode}`)
  }

  const mediaSource = data.MediaSources?.[0]
  const playSessionId = data.PlaySessionId
  if (!mediaSource?.Id || !playSessionId) {
    throw new Error('Jellyfin did not return a playable media source.')
  }

  const { audioTracks, subtitleTracks } = listTracks(mediaSource)
  // Force -1 on the stream URL unless we're actually burning image subs in.
  const stream = chooseStream(
    itemId,
    mediaSource,
    playSessionId,
    burnIn ? subtitleStreamIndex : -1,
  )

  return {
    ...stream,
    playSessionId,
    mediaSourceId: mediaSource.Id,
    mediaSource,
    audioTracks,
    subtitleTracks,
    audioStreamIndex:
      options.audioStreamIndex ??
      mediaSource.DefaultAudioStreamIndex ??
      audioTracks[0]?.index ??
      0,
    subtitleStreamIndex,
    startPositionTicks,
    runTimeTicks: mediaSource.RunTimeTicks ?? item.RunTimeTicks ?? undefined,
  }
}

function toPlayMethod(method: PlayMethodKind) {
  if (method === 'DirectPlay') return PlayMethod.DirectPlay
  if (method === 'DirectStream') return PlayMethod.DirectStream
  return PlayMethod.Transcode
}

export async function reportPlaybackStart(
  itemId: string,
  playback: ResolvedPlayback,
): Promise<void> {
  await getPlaystateApi(getJellyfinApi()).reportPlaybackStart({
    playbackStartInfo: {
      ItemId: itemId,
      MediaSourceId: playback.mediaSourceId,
      PlaySessionId: playback.playSessionId,
      CanSeek: true,
      PlayMethod: toPlayMethod(playback.method),
      AudioStreamIndex: playback.audioStreamIndex,
      SubtitleStreamIndex:
        playback.subtitleStreamIndex >= 0 ? playback.subtitleStreamIndex : undefined,
      PositionTicks: playback.startPositionTicks,
    },
  })
}

export async function reportPlaybackProgress(
  itemId: string,
  playback: ResolvedPlayback,
  positionTicks: number,
  isPaused: boolean,
): Promise<void> {
  await getPlaystateApi(getJellyfinApi()).reportPlaybackProgress({
    playbackProgressInfo: {
      ItemId: itemId,
      MediaSourceId: playback.mediaSourceId,
      PlaySessionId: playback.playSessionId,
      CanSeek: true,
      IsPaused: isPaused,
      PlayMethod: toPlayMethod(playback.method),
      AudioStreamIndex: playback.audioStreamIndex,
      SubtitleStreamIndex:
        playback.subtitleStreamIndex >= 0 ? playback.subtitleStreamIndex : undefined,
      PositionTicks: positionTicks,
    },
  })
}

export async function reportPlaybackStopped(
  itemId: string,
  playback: ResolvedPlayback,
  positionTicks: number,
): Promise<void> {
  await getPlaystateApi(getJellyfinApi()).reportPlaybackStopped({
    playbackStopInfo: {
      ItemId: itemId,
      MediaSourceId: playback.mediaSourceId,
      PlaySessionId: playback.playSessionId,
      PositionTicks: positionTicks,
    },
  })
}

export type SkipSegment = {
  type: 'Intro' | 'Outro'
  /** Seconds from the start of the video. */
  start: number
  end: number
}

/**
 * Intro and credits markers for "Skip Intro" / "Next Episode". These only exist
 * when a Jellyfin plugin has analysed the file, so no markers is the normal case.
 */
export async function fetchSkipSegments(itemId: string): Promise<SkipSegment[]> {
  const { data } = await getMediaSegmentsApi(getJellyfinApi()).getItemSegments({
    itemId,
    includeSegmentTypes: [MediaSegmentType.Intro, MediaSegmentType.Outro],
  })

  const segments: SkipSegment[] = []
  for (const segment of data.Items ?? []) {
    if (segment.StartTicks == null || segment.EndTicks == null) continue
    if (segment.Type !== MediaSegmentType.Intro && segment.Type !== MediaSegmentType.Outro) {
      continue
    }
    segments.push({
      type: segment.Type,
      start: ticksToSeconds(segment.StartTicks),
      end: ticksToSeconds(segment.EndTicks),
    })
  }
  return segments
}

/** Scrub-bar preview thumbnails ("trickplay"), stored by Jellyfin as tiled sheets. */
export type TrickplaySheet = {
  itemId: string
  mediaSourceId: string
  /** Size of one thumbnail in the sheet, in pixels. */
  width: number
  height: number
  columns: number
  rows: number
  count: number
  intervalSeconds: number
}

/** Preview thumbnails for an item, or null when Jellyfin hasn't generated any. */
export function getTrickplaySheet(
  item: BaseItemDto,
  mediaSourceId?: string,
): TrickplaySheet | null {
  const bySource = item.Trickplay
  if (!item.Id || !bySource) return null

  const sourceId =
    mediaSourceId && bySource[mediaSourceId] ? mediaSourceId : Object.keys(bySource)[0]
  const byWidth = sourceId ? bySource[sourceId] : undefined
  if (!sourceId || !byWidth) return null

  // The smallest resolution is plenty for a tooltip-sized preview.
  const info = Object.values(byWidth)
    .filter((entry) => entry.Width && entry.Height)
    .sort((a, b) => a.Width! - b.Width!)[0]
  if (!info?.TileWidth || !info.TileHeight || !info.Interval || !info.ThumbnailCount) {
    return null
  }

  return {
    itemId: item.Id,
    mediaSourceId: sourceId,
    width: info.Width!,
    height: info.Height!,
    columns: info.TileWidth,
    rows: info.TileHeight,
    count: info.ThumbnailCount,
    intervalSeconds: info.Interval / 1000,
  }
}

/** Which sheet image, and which cell in it, shows the video at `seconds`. */
export function getTrickplayFrame(
  sheet: TrickplaySheet,
  seconds: number,
): { url: string; column: number; row: number } {
  const index = Math.min(
    Math.max(Math.floor(seconds / sheet.intervalSeconds), 0),
    sheet.count - 1,
  )
  const perSheet = sheet.columns * sheet.rows
  const cell = index % perSheet
  const params = new URLSearchParams({ MediaSourceId: sheet.mediaSourceId })
  const token = getJellyfinApi().accessToken
  if (token) params.set('api_key', token)

  return {
    url: `${JELLYFIN_BASE_PATH}/Videos/${sheet.itemId}/Trickplay/${sheet.width}/${Math.floor(
      index / perSheet,
    )}.jpg?${params.toString()}`,
    column: cell % sheet.columns,
    row: Math.floor(cell / sheet.columns),
  }
}

export function secondsToTicks(seconds: number): number {
  return Math.floor(seconds * 10_000_000)
}

export function ticksToSeconds(ticks: number): number {
  return ticks / 10_000_000
}

export function formatPlayerTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00'
  const total = Math.floor(seconds)
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const secs = total % 60
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
  }
  return `${minutes}:${String(secs).padStart(2, '0')}`
}
