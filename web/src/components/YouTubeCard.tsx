import { Link } from 'react-router-dom'
import {
  formatPublishedDate,
  youtubeWatchPath,
  type YouTubeVideo,
} from '../lib/youtube'

type YouTubeCardProps = {
  video: YouTubeVideo
  size?: 'row' | 'grid'
}

export function YouTubeCard({ video, size = 'row' }: YouTubeCardProps) {
  const widthClass = size === 'grid' ? 'w-full' : 'w-[16rem] sm:w-[18rem]'
  const published = formatPublishedDate(video.publishedAt)

  return (
    <Link
      to={youtubeWatchPath(video.id)}
      state={{ video }}
      className={`group ${widthClass} shrink-0 text-left no-underline outline-none`}
    >
      <div className="relative aspect-video overflow-hidden rounded-md bg-[var(--surface)] ring-1 ring-[var(--border)] transition duration-200 group-hover:ring-[var(--brand)] group-focus-visible:ring-2 group-focus-visible:ring-[var(--brand)]">
        <img
          src={video.thumbnailUrl}
          alt=""
          loading="lazy"
          className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent opacity-80" />
        <span className="absolute bottom-2 left-2 rounded bg-black/70 px-1.5 py-0.5 text-[0.65rem] font-medium uppercase tracking-wide text-[var(--text-strong)]">
          YouTube
        </span>
      </div>
      <div className="mt-2 px-0.5">
        <p className="line-clamp-2 text-sm font-medium text-[var(--text-strong)] transition group-hover:text-[var(--brand)]">
          {video.title}
        </p>
        <p className="mt-0.5 line-clamp-1 text-xs text-[var(--muted)]">
          {video.channelName}
          {published ? ` · ${published}` : ''}
        </p>
      </div>
    </Link>
  )
}
