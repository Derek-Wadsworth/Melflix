import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto'
import { formatRuntime, isSeriesItem } from '../lib/library'

type MetaLineProps = {
  item: BaseItemDto
  className?: string
}

function lengthLabel(item: BaseItemDto): string | null {
  if (isSeriesItem(item)) {
    const seasons = item.ChildCount
    if (!seasons) return null
    return `${seasons} Season${seasons === 1 ? '' : 's'}`
  }
  return formatRuntime(item.RunTimeTicks)
}

/** Compact metadata: score tag, year, age rating, runtime or season count. */
export function MetaLine({ item, className = '' }: MetaLineProps) {
  const score = item.CommunityRating != null ? item.CommunityRating.toFixed(1) : null
  const critic = score == null && item.CriticRating != null ? Math.round(item.CriticRating) : null
  const length = lengthLabel(item)

  if (!score && critic == null && !item.ProductionYear && !item.OfficialRating && !length) {
    return null
  }

  return (
    <p
      className={`m-0 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-[var(--text)] ${className}`}
    >
      {score ? (
        <span className="font-bold text-[var(--brand)]">
          <span aria-hidden>★ {score}</span>
          <span className="sr-only">Rated {score} out of 10</span>
        </span>
      ) : null}
      {critic != null ? (
        <span className="font-bold text-[var(--brand)]">
          {critic}%<span className="sr-only"> critic score</span>
        </span>
      ) : null}
      {item.ProductionYear ? <span>{item.ProductionYear}</span> : null}
      {item.OfficialRating ? (
        <span className="rounded-[3px] border border-white/45 px-1.5 text-xs leading-5 text-white">
          <span className="sr-only">Age rating </span>
          {item.OfficialRating}
        </span>
      ) : null}
      {length ? <span>{length}</span> : null}
    </p>
  )
}
