import { Link } from 'react-router-dom'
import {
  formatPublishedDate,
  youtubeWatchPath,
  type YouTubeVideo,
} from '../lib/youtube'
import { PlayIcon } from './icons'

type YouTubeCardProps = {
  video: YouTubeVideo
  /** Show the channel name in the caption (mixed lists). */
  showChannel?: boolean
  /** Show manual tags under the caption. */
  showTags?: boolean
  /** Where the watch page should send “back” (e.g. `/music`). */
  backTo?: string
}

/** 16:9 card for a YouTube video; plays in the embedded player. */
export function YouTubeCard({
  video,
  showChannel = false,
  showTags = false,
  backTo,
}: YouTubeCardProps) {
  const published = formatPublishedDate(video.publishedAt)
  const meta = [showChannel ? video.channelName : null, published].filter(Boolean).join(' · ')
  const videoTags = video.tags ?? []
  const tags = showTags && videoTags.length > 0 ? videoTags.join(' · ') : null

  return (
    <Link
      to={youtubeWatchPath(video.id)}
      state={{ video, backTo }}
      className="group/card block rounded-[4px] no-underline"
    >
      <div className="relative aspect-video overflow-hidden rounded-[4px] bg-[var(--surface)]">
        <img
          src={video.thumbnailUrl}
          alt=""
          loading="lazy"
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 ease-out group-hover/card:scale-105"
          onError={(event) => {
            const img = event.currentTarget
            const fallback = `https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`
            if (img.src !== fallback) img.src = fallback
          }}
        />
        <span
          aria-hidden
          className="absolute inset-0 flex items-center justify-center bg-black/35 opacity-0 transition-opacity duration-200 group-hover/card:opacity-100 group-focus-visible/card:opacity-100"
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-white bg-black/50 text-xl text-white">
            <PlayIcon />
          </span>
        </span>
      </div>
      <p className="m-0 mt-2 line-clamp-2 text-sm font-medium leading-snug text-[var(--text)]">
        {video.title}
      </p>
      {meta ? <p className="m-0 mt-1 text-xs text-[var(--muted)]">{meta}</p> : null}
      {tags ? <p className="m-0 mt-1 line-clamp-1 text-xs text-[var(--muted)]">{tags}</p> : null}
    </Link>
  )
}
