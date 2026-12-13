import { useMemo } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  YOUTUBE_CHANNELS,
  fetchAllChannelVideos,
  formatPublishedDate,
  type YouTubeVideo,
} from '../lib/youtube'

type LocationState = {
  video?: YouTubeVideo
}

export function YouTubeWatchPage() {
  const { videoId = '' } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const stateVideo = (location.state as LocationState | null)?.video

  const catalogQuery = useQuery({
    queryKey: ['youtube', 'all-channels'],
    queryFn: ({ signal }) => fetchAllChannelVideos(signal),
    staleTime: 1000 * 60 * 30,
    enabled: Boolean(videoId) && (!stateVideo || stateVideo.id !== videoId),
  })

  const video = useMemo(() => {
    if (stateVideo?.id === videoId) return stateVideo
    if (!catalogQuery.data) return null
    for (const { videos } of catalogQuery.data) {
      const match = videos.find((v) => v.id === videoId)
      if (match) return match
    }
    return null
  }, [catalogQuery.data, stateVideo, videoId])

  const published = video ? formatPublishedDate(video.publishedAt) : null
  const channelMeta = video
    ? YOUTUBE_CHANNELS.find((c) => c.id === video.channelId)
    : undefined

  if (!videoId) {
    return (
      <div className="flex h-svh flex-col items-center justify-center gap-4 bg-black px-6">
        <p className="text-[var(--danger)]">Missing video id.</p>
        <Link to="/youtube" className="text-[var(--brand)]">
          Back to YouTube
        </Link>
      </div>
    )
  }

  return (
    <div className="flex min-h-svh flex-col bg-black text-[var(--text)]">
      <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="rounded-md border border-white/20 bg-transparent px-3 py-1.5 text-sm text-[var(--text)] transition hover:border-[var(--brand)] hover:text-[var(--brand)]"
        >
          Back
        </button>
        <Link
          to="/youtube"
          className="text-sm text-[var(--muted)] no-underline transition hover:text-[var(--brand)]"
        >
          All creators
        </Link>
      </div>

      <div className="mx-auto w-full max-w-5xl flex-1 px-4 pb-10 sm:px-6">
        <div className="relative aspect-video overflow-hidden rounded-md bg-[#111] ring-1 ring-white/10">
          <iframe
            title={video?.title ?? 'YouTube video'}
            src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?rel=0&modestbranding=1`}
            className="absolute inset-0 h-full w-full border-0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        </div>

        <div className="mt-5">
          {catalogQuery.isLoading && !video ? (
            <p className="text-sm text-[var(--muted)]">Loading details…</p>
          ) : null}
          <h1 className="font-[family-name:var(--font-display)] text-2xl text-[var(--text-strong)] sm:text-3xl">
            {video?.title ?? 'YouTube video'}
          </h1>
          <p className="mt-2 text-sm text-[var(--muted)]">
            {video?.channelName ?? channelMeta?.name ?? 'YouTube'}
            {published ? ` · ${published}` : ''}
          </p>
          {video?.description ? (
            <p className="mt-4 max-w-3xl whitespace-pre-wrap text-sm leading-relaxed text-[var(--text)]/90">
              {video.description.slice(0, 600)}
              {video.description.length > 600 ? '…' : ''}
            </p>
          ) : null}
          <a
            href={`https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`}
            target="_blank"
            rel="noreferrer"
            className="mt-4 inline-block text-sm text-[var(--brand)]"
          >
            Open on YouTube
          </a>
        </div>
      </div>
    </div>
  )
}
