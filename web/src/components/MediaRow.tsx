import { useRef } from 'react'
import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto'
import { PosterCard } from './PosterCard'
import { PosterSkeleton } from './PosterSkeleton'

type MediaRowProps = {
  title: string
  items?: BaseItemDto[]
  isLoading?: boolean
  isError?: boolean
  emptyLabel?: string
  hideWhenEmpty?: boolean
}

export function MediaRow({
  title,
  items,
  isLoading,
  isError,
  emptyLabel = 'Nothing here yet.',
  hideWhenEmpty = true,
}: MediaRowProps) {
  const scrollerRef = useRef<HTMLDivElement>(null)

  if (hideWhenEmpty && !isLoading && !isError && items && items.length === 0) {
    return null
  }

  function scrollBy(direction: -1 | 1) {
    const node = scrollerRef.current
    if (!node) return
    node.scrollBy({ left: direction * Math.max(280, node.clientWidth * 0.8), behavior: 'smooth' })
  }

  return (
    <section className="relative">
      <div className="mb-3 flex items-end justify-between gap-3 px-6">
        <h2 className="font-[family-name:var(--font-display)] text-2xl text-[var(--text-strong)]">
          {title}
        </h2>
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
        <p className="px-6 text-sm text-[var(--danger)]">Couldn’t load {title.toLowerCase()}.</p>
      ) : (
        <div
          ref={scrollerRef}
          className="flex gap-3 overflow-x-auto px-6 pb-2 [scrollbar-width:thin] scroll-smooth"
        >
          {isLoading ? (
            <PosterSkeleton count={8} />
          ) : items && items.length > 0 ? (
            items.map((item) => <PosterCard key={item.Id} item={item} />)
          ) : (
            <p className="text-sm text-[var(--muted)]">{emptyLabel}</p>
          )}
        </div>
      )}
    </section>
  )
}
