import { useMemo } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeftIcon } from '../components/icons'
import { textLink } from '../lib/styles'
import {
  YOUTUBE_CHANNELS,
  fetchYoutubeCatalog,
  formatPublishedDate,
  type YouTubeVideo,
} from '../lib/youtube'

type LocationState = {
  video?: YouTubeVideo
  backTo?: string
}

export function YouTubeWatchPage() {
  const { videoId = '' } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const state = location.state as LocationState | null
  const stateVideo = state?.video
  const backTo = state?.backTo === '/music' ? '/music' : '/youtube'
  const backLabel = backTo === '/music' ? 'Music' : 'All creators'

  const catalogQuery = useQuery({
    queryKey: ['youtube', 'catalog'],
    queryFn: ({ signal }) => fetchYoutubeCatalog(signal),
    staleTime: 1000 * 60 * 30,
    enabled: Boolean(videoId) && (!stateVideo || stateVideo.id !== videoId),
  })

  const video = useMemo(() => {
    if (stateVideo?.id === videoId) return stateVideo
    if (!catalogQuery.data) return null
    return catalogQuery.data.find((v) => v.id === videoId) ?? null
  }, [catalogQuery.data, stateVideo, videoId])

  const published = video ? formatPublishedDate(video.publishedAt) : null
  const channelMeta = video
    ? YOUTUBE_CHANNELS.find((c) => c.id === video.channelId)
    : undefined

  if (!videoId) {
    return (
      <div className="flex h-svh flex-col items-center justify-center gap-4 bg-black px-6">
        <p className="text-[var(--danger)]">Missing video id.</p>
        <Link to={backTo} className={textLink}>
          Back to {backLabel}
        </Link>
      </div>
    )
  }

  return (
    <div className="flex min-h-svh flex-col bg-black text-[var(--text)]">
      <div className="page-x flex items-center justify-between gap-3 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <button
          type="button"
          onClick={() => {
            if (location.key !== 'default') navigate(-1)
            else navigate(backTo, { replace: true })
          }}
          aria-label="Back"
          title="Back"
          className="flex h-11 w-11 items-center justify-center rounded-full border-0 bg-transparent text-[1.6rem] text-white transition-transform duration-200 hover:scale-115"
        >
          <ArrowLeftIcon />
        </button>
        <Link to={backTo} className={`${textLink} text-sm`}>
          {backLabel}
        </Link>
      </div>

      <div className="mx-auto w-full max-w-5xl flex-1 px-4 pb-10 sm:px-6">
        <div className="relative aspect-video overflow-hidden rounded-md bg-[#111]">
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
            <div aria-busy="true" aria-label="Loading video details">
              <div className="skeleton h-7 w-3/4 rounded-sm" />
              <div className="skeleton mt-3 h-4 w-48 rounded-sm" />
            </div>
          ) : (
            <>
              <h1 className="m-0 text-2xl font-bold leading-tight text-white sm:text-3xl">
                {video?.title ?? 'YouTube video'}
              </h1>
              <p className="m-0 mt-2 text-sm text-[var(--muted)]">
                {video?.channelName ?? channelMeta?.name ?? 'YouTube'}
                {published ? ` · ${published}` : ''}
              </p>
              {video?.tags?.length ? (
                <p className="m-0 mt-2 text-sm text-[var(--muted)]">
                  {video.tags.join(' · ')}
                </p>
              ) : null}
            </>
          )}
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
            className={`${textLink} mt-4 inline-block text-sm`}
          >
            Open on YouTube
          </a>
        </div>
      </div>
    </div>
  )
}
