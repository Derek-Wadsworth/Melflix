import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto'
import { PosterCard } from './PosterCard'

type MediaGridProps = {
  items?: BaseItemDto[]
  isLoading?: boolean
  /** 2:3 posters (default) or 16:9 thumbnails for home videos. */
  variant?: 'poster' | 'thumb'
  /** Fewer, larger columns for narrow containers such as the detail modal. */
  density?: 'page' | 'compact'
  skeletonCount?: number
}

const COLUMNS = {
  page: {
    poster:
      'grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 2xl:grid-cols-8',
    thumb: 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6',
  },
  compact: {
    poster: 'grid-cols-3 sm:grid-cols-4 md:grid-cols-5',
    thumb: 'grid-cols-2 sm:grid-cols-3',
  },
}

/** Wrapping grid of title cards with captions, plus its skeleton state. */
export function MediaGrid({
  items,
  isLoading,
  variant = 'poster',
  density = 'page',
  skeletonCount = 14,
}: MediaGridProps) {
  const grid = `m-0 grid list-none gap-x-2 gap-y-7 p-0 ${COLUMNS[density][variant]}`

  if (isLoading) {
    return (
      <ul className={grid} aria-busy="true" aria-label="Loading titles">
        {Array.from({ length: skeletonCount }, (_, index) => (
          <li key={index} aria-hidden>
            <div
              className={`skeleton rounded-[4px] ${
                variant === 'poster' ? 'aspect-[2/3]' : 'aspect-video'
              }`}
            />
            <div className="skeleton mt-2 h-3 w-4/5 rounded-sm" />
            <div className="skeleton mt-1.5 h-2.5 w-1/3 rounded-sm" />
          </li>
        ))}
      </ul>
    )
  }

  return (
    <ul className={grid}>
      {(items ?? []).map((item) => (
        <li key={item.Id} className="min-w-0">
          <PosterCard item={item} variant={variant} showTitle />
        </li>
      ))}
    </ul>
  )
}
