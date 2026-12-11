import { Link } from 'react-router-dom'
import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto'
import { getPrimaryImageUrl } from '../lib/images'
import { getItemTitle, getProgressPercent } from '../lib/library'

type PosterCardProps = {
  item: BaseItemDto
  size?: 'row' | 'grid'
}

export function PosterCard({ item, size = 'row' }: PosterCardProps) {
  const title = getItemTitle(item)
  const imageUrl = getPrimaryImageUrl(item, size === 'grid' ? 400 : 280)
  const progress = getProgressPercent(item)
  const year = item.ProductionYear
  const widthClass = size === 'grid' ? 'w-full' : 'w-[9.5rem] sm:w-[10.5rem]'

  return (
    <Link
      to={`/title/${item.Id}`}
      className={`group ${widthClass} shrink-0 text-left no-underline outline-none`}
    >
      <div className="relative aspect-[2/3] overflow-hidden rounded-md bg-[var(--surface)] ring-1 ring-[var(--border)] transition duration-200 group-hover:ring-[var(--brand)] group-focus-visible:ring-2 group-focus-visible:ring-[var(--brand)]">
        {imageUrl ? (
          <img
            src={imageUrl}
            alt=""
            loading="lazy"
            className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full items-end bg-[linear-gradient(160deg,#2a221c,#15110f)] p-3">
            <span className="line-clamp-3 text-sm text-[var(--muted)]">{title}</span>
          </div>
        )}
        {progress != null ? (
          <div className="absolute inset-x-0 bottom-0 h-1 bg-black/50">
            <div
              className="h-full bg-[var(--brand)]"
              style={{ width: `${progress}%` }}
            />
          </div>
        ) : null}
      </div>
      <div className="mt-2 px-0.5">
        <p className="line-clamp-2 text-sm font-medium text-[var(--text-strong)] transition group-hover:text-[var(--brand)]">
          {title}
        </p>
        {year ? <p className="mt-0.5 text-xs text-[var(--muted)]">{year}</p> : null}
      </div>
    </Link>
  )
}
