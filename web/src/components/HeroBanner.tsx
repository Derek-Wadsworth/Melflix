import { Link } from 'react-router-dom'
import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto'
import { getBackdropImageUrl } from '../lib/images'
import { getItemTitle } from '../lib/library'

type HeroBannerProps = {
  item?: BaseItemDto
  isLoading?: boolean
  isError?: boolean
}

export function HeroBanner({ item, isLoading, isError }: HeroBannerProps) {
  if (isLoading) {
    return (
      <div className="relative h-[min(68vh,34rem)] w-full animate-pulse bg-[var(--surface)]" />
    )
  }

  if (isError || !item) {
    return (
      <div className="relative flex h-[min(52vh,26rem)] w-full items-end bg-[linear-gradient(160deg,#1c1714,#0e0c0b)] px-6 pb-10">
        <div>
          <p className="font-[family-name:var(--font-display)] text-5xl text-[var(--brand)]">
            MelFlix
          </p>
          <p className="mt-2 max-w-md text-[var(--muted)]">
            {isError
              ? 'Couldn’t load featured titles. Check that Jellyfin is running and your library is scanned.'
              : 'Add a few movies or home videos to Jellyfin to fill this banner.'}
          </p>
        </div>
      </div>
    )
  }

  const title = getItemTitle(item)
  const backdrop = getBackdropImageUrl(item)
  const overview = item.Overview

  return (
    <section className="relative h-[min(72vh,38rem)] w-full overflow-hidden">
      {backdrop ? (
        <img
          src={backdrop}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : (
        <div className="absolute inset-0 bg-[linear-gradient(160deg,#2a221c,#0e0c0b)]" />
      )}
      <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(12,10,9,0.92)_12%,rgba(12,10,9,0.55)_48%,rgba(12,10,9,0.2)_100%)]" />
      <div className="absolute inset-0 bg-[linear-gradient(0deg,rgba(12,10,9,0.95)_0%,transparent_42%)]" />

      <div className="relative z-10 flex h-full max-w-3xl flex-col justify-end px-4 pb-10 pt-24 sm:px-6 sm:pb-12">
        <p className="mb-2 text-xs uppercase tracking-[0.2em] text-[var(--brand)]">Featured</p>
        <h1 className="font-[family-name:var(--font-display)] text-3xl leading-tight text-[var(--text-strong)] sm:text-6xl">
          {title}
        </h1>
        {overview ? (
          <p className="mt-3 line-clamp-3 max-w-xl text-sm text-[var(--muted)] sm:text-base">
            {overview}
          </p>
        ) : null}
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            to={`/title/${item.Id}`}
            className="inline-flex min-h-11 items-center rounded-md bg-[var(--brand)] px-5 py-2.5 text-sm font-medium text-[var(--brand-ink)] no-underline transition hover:brightness-110"
          >
            View details
          </Link>
          <Link
            to="/library"
            className="inline-flex min-h-11 items-center rounded-md border border-[var(--border)] bg-black/30 px-5 py-2.5 text-sm text-[var(--text)] no-underline backdrop-blur-sm transition hover:border-[var(--brand)]"
          >
            Browse library
          </Link>
        </div>
      </div>
    </section>
  )
}
