import { useRef } from 'react'
import { Link } from 'react-router-dom'
import type { YouTubeVideo } from '../lib/youtube'
import { YouTubeCard } from './YouTubeCard'

type YouTubeRowProps = {
  title: string
  videos?: YouTubeVideo[]
  isLoading?: boolean
  isError?: boolean
  emptyLabel?: string
  hideWhenEmpty?: boolean
  seeAllTo?: string
}

export function YouTubeRow({
  title,
  videos,
  isLoading,
  isError,
  emptyLabel = 'No videos yet.',
  hideWhenEmpty = true,
  seeAllTo = '/youtube',
}: YouTubeRowProps) {
  const scrollerRef = useRef<HTMLDivElement>(null)

  if (hideWhenEmpty && !isLoading && !isError && videos && videos.length === 0) {
    return null
  }

  function scrollBy(direction: -1 | 1) {
    const node = scrollerRef.current
    if (!node) return
    node.scrollBy({ left: direction * Math.max(320, node.clientWidth * 0.8), behavior: 'smooth' })
  }

  return (
    <section className="relative">
      <div className="mb-3 flex items-end justify-between gap-3 px-6">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
          <h2 className="font-[family-name:var(--font-display)] text-2xl text-[var(--text-strong)]">
            {title}
          </h2>
          {seeAllTo ? (
            <Link
              to={seeAllTo}
              className="text-sm text-[var(--muted)] no-underline transition hover:text-[var(--brand)]"
            >
              See all
            </Link>
          ) : null}
        </div>
        <div className="hidden gap-2 sm:flex">
          <button
            type="button"
            aria-label={`Scroll ${title} left`}
            onClick={() => scrollBy(-1)}
            className="rounded-md border border-[var(--border)] bg-transparent px-2.5 py-1 text-sm text-[var(--muted)] transition hover:border-[var(--brand)] hover:text-[var(--brand)]"
          >
            ‹
          </button>
          <button
            type="button"
            aria-label={`Scroll ${title} right`}
            onClick={() => scrollBy(1)}
            className="rounded-md border border-[var(--border)] bg-transparent px-2.5 py-1 text-sm text-[var(--muted)] transition hover:border-[var(--brand)] hover:text-[var(--brand)]"
          >
            ›
          </button>
        </div>
      </div>

      {isError ? (
        <p className="px-6 text-sm text-[var(--danger)]">Couldn't load {title}.</p>
      ) : (
        <div
          ref={scrollerRef}
          className="flex gap-3 overflow-x-auto px-6 pb-2 [scrollbar-width:thin] scroll-smooth"
        >
          {isLoading ? (
            Array.from({ length: 6 }, (_, index) => (
              <div key={index} className="w-[16rem] shrink-0 animate-pulse sm:w-[18rem]">
                <div className="aspect-video rounded-md bg-[var(--surface)] ring-1 ring-[var(--border)]" />
                <div className="mt-2 h-3 w-3/4 rounded bg-[var(--surface)]" />
                <div className="mt-1.5 h-2.5 w-1/2 rounded bg-[var(--surface)]" />
              </div>
            ))
          ) : videos && videos.length > 0 ? (
            videos.map((video) => <YouTubeCard key={video.id} video={video} />)
          ) : (
            <p className="text-sm text-[var(--muted)]">{emptyLabel}</p>
          )}
        </div>
      )}
    </section>
  )
}
