import { useRef, type KeyboardEvent } from 'react'
import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto'
import { useHoverPreview } from '../hooks/useHoverPreview'
import { getLogoImageUrl, getPosterImageUrl, getWideImage } from '../lib/images'
import { getItemTitle, getProgressPercent } from '../lib/library'
import { Artwork } from './Artwork'
import { TitleLink } from './TitleLink'

type PosterCardProps = {
  item: BaseItemDto
  /** `thumb` is a 16:9 still, `poster` is 2:3 box art. */
  variant?: 'thumb' | 'poster'
  /** Show the title and year under the artwork (grids, search results). */
  showTitle?: boolean
  className?: string
}

const fallbackArt =
  'absolute inset-0 flex items-end bg-[linear-gradient(155deg,#2e2e2e,#191919)] p-[8%]'

/**
 * A title card. Opens the detail modal on click/Enter/tap; on desktop, resting
 * the pointer or keyboard focus on it opens the hover preview.
 */
export function PosterCard({
  item,
  variant = 'poster',
  showTitle = false,
  className = '',
}: PosterCardProps) {
  const anchorRef = useRef<HTMLAnchorElement>(null)
  const preview = useHoverPreview()
  const itemId = item.Id!
  const title = getItemTitle(item)
  const progress = getProgressPercent(item)
  const previewOpen = preview?.openItemId === itemId

  const label = progress != null ? `${title}, ${Math.round(progress)}% watched` : title

  function onKeyDown(event: KeyboardEvent<HTMLAnchorElement>) {
    // With the preview open, Tab steps into it instead of on to the next card.
    if (event.key === 'Tab' && !event.shiftKey && previewOpen && preview?.focusPreview()) {
      event.preventDefault()
    }
  }

  return (
    <div className={className}>
      <TitleLink
        ref={anchorRef}
        itemId={itemId}
        aria-label={label}
        onMouseEnter={() => {
          if (anchorRef.current) preview?.request(item, anchorRef.current, 'pointer')
        }}
        onMouseLeave={() => preview?.release(itemId)}
        onFocus={(event) => {
          if (event.currentTarget.matches(':focus-visible')) {
            preview?.request(item, event.currentTarget, 'focus')
          }
        }}
        onBlur={() => preview?.release(itemId)}
        onClick={() => preview?.close()}
        onKeyDown={onKeyDown}
        className={`relative block overflow-hidden rounded-[4px] bg-[var(--surface)] no-underline transition-[filter] duration-200 hover:brightness-110 ${
          variant === 'poster' ? 'aspect-[2/3]' : 'aspect-video'
        }`}
      >
        {variant === 'poster' ? <PosterArt item={item} title={title} /> : null}
        {variant === 'thumb' ? <ThumbArt item={item} title={title} /> : null}

        {progress != null ? (
          <span aria-hidden className="absolute inset-x-0 bottom-0 h-[3px] bg-white/30">
            <span
              className="block h-full bg-[var(--brand)]"
              style={{ width: `${Math.max(progress, 2)}%` }}
            />
          </span>
        ) : null}
      </TitleLink>

      {showTitle ? (
        <div aria-hidden className="mt-2 px-0.5">
          <p className="m-0 line-clamp-1 text-sm font-medium text-[var(--text)]">{title}</p>
          {item.ProductionYear ? (
            <p className="m-0 mt-0.5 text-xs text-[var(--muted)]">{item.ProductionYear}</p>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

function PosterArt({ item, title }: { item: BaseItemDto; title: string }) {
  const poster = getPosterImageUrl(item, 360)
  if (poster) return <Artwork url={poster} />

  const wide = getWideImage(item, 480)
  if (wide) return <Artwork url={wide.url} fit="frame" />

  return (
    <span className={fallbackArt}>
      <span className="line-clamp-4 text-sm font-semibold text-[var(--text)]">{title}</span>
    </span>
  )
}

function ThumbArt({ item, title }: { item: BaseItemDto; title: string }) {
  const wide = getWideImage(item, 640)

  if (!wide) {
    return (
      <span className={fallbackArt}>
        <span className="line-clamp-2 text-sm font-semibold text-[var(--text)]">{title}</span>
      </span>
    )
  }

  const logo = wide.titled ? undefined : getLogoImageUrl(item, 320)

  return (
    <>
      <Artwork url={wide.url} fit={wide.kind === 'poster' ? 'frame' : 'cover'} />
      {wide.titled ? null : (
        <>
          <span
            aria-hidden
            className="absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-black/85 via-black/35 to-transparent"
          />
          {logo ? (
            <img
              src={logo}
              alt=""
              loading="lazy"
              className="absolute bottom-[9%] left-[6%] max-h-[34%] max-w-[58%] object-contain object-left-bottom drop-shadow-[0_1px_6px_rgba(0,0,0,0.7)]"
            />
          ) : (
            <span className="absolute inset-x-[6%] bottom-[8%] line-clamp-2 text-[clamp(0.8rem,1.05vw,1rem)] font-bold leading-tight text-white [text-shadow:0_1px_6px_rgba(0,0,0,0.8)]">
              {title}
            </span>
          )}
        </>
      )}
    </>
  )
}
