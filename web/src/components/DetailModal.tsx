import { useCallback, useEffect, useId, useRef, type MouseEvent } from 'react'
import { createPortal } from 'react-dom'
import { useQuery } from '@tanstack/react-query'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind'
import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto'
import { useAuth } from '../auth/AuthContext'
import { useItemActions } from '../hooks/useItemActions'
import { usePlayTarget } from '../hooks/usePlayTarget'
import { useScrollLock } from '../hooks/useScrollLock'
import type { DetailLocationState } from '../lib/detailNav'
import { getLogoImageUrl, getWideImage } from '../lib/images'
import {
  fetchItem,
  fetchSimilarItems,
  formatRuntime,
  getProgressPercent,
  isSeriesItem,
} from '../lib/library'
import { primaryButton, roundButton, sectionTitle, textLink } from '../lib/styles'
import { Artwork } from './Artwork'
import { CastRow } from './CastRow'
import { CheckIcon, CloseIcon, PlayIcon, PlusIcon, ThumbUpIcon } from './icons'
import { MediaGrid } from './MediaGrid'
import { MetaLine } from './MetaLine'
import { SeasonEpisodes } from './SeasonEpisodes'
import { TitleLink } from './TitleLink'

/**
 * Title details, shown as a dialog over the page the user came from. That page
 * stays mounted underneath, so closing lands back on the same scroll position.
 */
export function DetailModal() {
  const { itemId = '' } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const { session } = useAuth()
  const userId = session!.userId
  const titleId = useId()
  const scrollRef = useRef<HTMLDivElement>(null)
  const dialogRef = useRef<HTMLDivElement>(null)

  const openedOverPage = Boolean(
    (location.state as DetailLocationState | null)?.backgroundLocation,
  )

  const close = useCallback(() => {
    // Opened from a page: step back to it. Opened from a direct link: go home.
    if (openedOverPage) navigate(-1)
    else navigate('/', { replace: true })
  }, [navigate, openedOverPage])

  useScrollLock()

  // Take focus on open, keep the page behind out of reach, and hand focus back on close.
  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const root = document.getElementById('root')
    root?.setAttribute('inert', '')
    dialogRef.current?.focus({ preventScroll: true })
    return () => {
      root?.removeAttribute('inert')
      if (opener?.isConnected) opener.focus({ preventScroll: true })
    }
  }, [])

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !event.defaultPrevented) close()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [close])

  // Picking another title inside the modal swaps the content: start it at the top.
  useEffect(() => {
    scrollRef.current?.scrollTo(0, 0)
  }, [itemId])

  const itemQuery = useQuery({
    queryKey: ['library', 'item', userId, itemId],
    queryFn: () => fetchItem(userId, itemId),
    enabled: Boolean(itemId),
  })

  function onBackdropClick(event: MouseEvent<HTMLDivElement>) {
    if (event.target === event.currentTarget) close()
  }

  const item = itemQuery.data

  return createPortal(
    <div
      ref={scrollRef}
      className="modal-backdrop fixed inset-0 z-50 overflow-y-auto overscroll-contain bg-black/75"
      onClick={onBackdropClick}
    >
      <div
        className="flex min-h-full items-start justify-center sm:px-6 sm:py-8"
        onClick={onBackdropClick}
      >
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          aria-busy={itemQuery.isLoading || undefined}
          tabIndex={-1}
          className="modal-sheet relative w-full max-w-[56rem] overflow-hidden bg-[#181818] text-[var(--text)] shadow-[0_16px_60px_rgba(0,0,0,0.8)] outline-none max-sm:min-h-svh sm:rounded-lg"
        >
          <button
            type="button"
            onClick={close}
            aria-label="Close"
            className="absolute right-3 top-[max(0.75rem,env(safe-area-inset-top))] z-20 flex h-10 w-10 items-center justify-center rounded-full bg-[#181818] text-xl text-white transition-colors duration-200 hover:bg-[#2e2e2e] sm:right-4 sm:top-4"
          >
            <CloseIcon />
          </button>

          {itemQuery.isLoading ? (
            <DetailSkeleton titleId={titleId} />
          ) : itemQuery.isError || !item ? (
            <div className="px-6 pb-14 pt-20 sm:px-12">
              <h2 id={titleId} className="m-0 text-2xl font-bold text-white">
                Couldn’t find that title
              </h2>
              <p className="mt-3 text-[var(--muted)]">
                It may have been removed from the library, or Jellyfin isn’t reachable right now.
              </p>
              <button
                type="button"
                onClick={close}
                className={`${textLink} mt-4 border-0 bg-transparent p-0`}
              >
                Go back
              </button>
            </div>
          ) : (
            <DetailContent key={item.Id} item={item} userId={userId} titleId={titleId} />
          )}
        </div>
      </div>
    </div>,
    document.body,
  )
}

function DetailSkeleton({ titleId }: { titleId: string }) {
  return (
    <div>
      <h2 id={titleId} className="sr-only">
        Loading title
      </h2>
      <div className="skeleton aspect-video max-h-[30rem] w-full" />
      <div className="px-5 pb-12 pt-6 sm:px-12">
        <div className="skeleton h-4 w-56 rounded-sm" />
        <div className="skeleton mt-5 h-3.5 w-full max-w-xl rounded-sm" />
        <div className="skeleton mt-2.5 h-3.5 w-full max-w-lg rounded-sm" />
        <div className="skeleton mt-2.5 h-3.5 w-2/5 rounded-sm" />
      </div>
    </div>
  )
}

function namesOf(item: BaseItemDto, kinds: string[], limit: number): string[] {
  return (item.People ?? [])
    .filter((person) => person.Name && person.Type && kinds.includes(person.Type))
    .slice(0, limit)
    .map((person) => person.Name!)
}

function remainingLabel(item: BaseItemDto): string | null {
  const position = item.UserData?.PlaybackPositionTicks ?? 0
  const total = item.RunTimeTicks ?? 0
  if (position <= 0 || total <= position) return null
  const left = formatRuntime(total - position)
  return left ? `${left} left` : null
}

function DetailContent({
  item,
  userId,
  titleId,
}: {
  item: BaseItemDto
  userId: string
  titleId: string
}) {
  const itemId = item.Id!
  const series = isSeriesItem(item)
  const episode = item.Type === BaseItemKind.Episode
  const title = (episode ? item.SeriesName : item.Name) ?? item.Name ?? 'Untitled'

  const playTarget = usePlayTarget(item)
  const actions = useItemActions(item)

  const similarQuery = useQuery({
    queryKey: ['library', 'similar', userId, itemId],
    queryFn: () => fetchSimilarItems(userId, itemId, 15),
  })

  const wide = getWideImage(item, 1280)
  const logo = getLogoImageUrl(item, 560)
  const progress = getProgressPercent(item)
  const remaining = remainingLabel(item)
  const genres = item.Genres ?? []
  const cast = namesOf(item, ['Actor', 'GuestStar'], 4)
  const directors = namesOf(item, ['Director'], 2)

  const episodeLabel = episode
    ? [
        item.ParentIndexNumber != null && item.IndexNumber != null
          ? `S${item.ParentIndexNumber}:E${item.IndexNumber}`
          : null,
        item.Name,
      ]
        .filter(Boolean)
        .join(' · ')
    : null

  const hasSimilar = similarQuery.isLoading || (similarQuery.data?.length ?? 0) > 0

  return (
    <>
      <div className="relative aspect-video max-h-[30rem] w-full overflow-hidden bg-[#181818] max-sm:aspect-[4/3]">
        {wide ? (
          // A pixel short of the bottom, so no sliver of artwork shows under the fade.
          <div className="absolute inset-x-0 bottom-px top-0">
            <Artwork url={wide.url} fit={wide.kind === 'poster' ? 'frame' : 'cover'} eager />
          </div>
        ) : (
          <div className="absolute inset-0 bg-[radial-gradient(120%_90%_at_80%_10%,color-mix(in_srgb,var(--brand)_28%,transparent),transparent_60%),linear-gradient(180deg,#262626,#181818)]" />
        )}
        <div className="absolute inset-0 bg-[linear-gradient(0deg,#181818_0%,rgba(24,24,24,0.72)_22%,rgba(24,24,24,0.15)_52%,transparent_70%)]" />

        <div className="absolute inset-x-0 bottom-0 px-5 pb-5 sm:px-12 sm:pb-8">
          <h2 id={titleId} className="m-0">
            {logo ? (
              <img
                src={logo}
                alt={title}
                className="max-h-[min(9rem,22vw)] w-auto max-w-[min(24rem,60%)] object-contain object-left-bottom drop-shadow-[0_2px_10px_rgba(0,0,0,0.6)]"
              />
            ) : (
              <span className="block max-w-[85%] text-[clamp(1.75rem,4.4vw,3.25rem)] font-extrabold leading-[1.05] tracking-[-0.02em] text-white [text-shadow:0_2px_14px_rgba(0,0,0,0.6)] [text-wrap:balance]">
                {title}
              </span>
            )}
          </h2>

          {progress != null && remaining ? (
            <div className="mt-4 flex max-w-xs items-center gap-3">
              <span className="h-1 flex-1 overflow-hidden rounded-full bg-white/30">
                <span
                  className="block h-full bg-[var(--brand)]"
                  style={{ width: `${Math.max(progress, 2)}%` }}
                />
              </span>
              <span className="text-xs font-medium text-white">{remaining}</span>
            </div>
          ) : null}

          <div className="mt-4 flex items-center gap-2.5 sm:mt-5">
            {playTarget.targetId ? (
              <Link
                to={`/watch/${playTarget.targetId}`}
                className={`${primaryButton} h-11 px-6 text-base sm:px-8`}
              >
                <PlayIcon className="text-[1.3em]" />
                {playTarget.resuming ? 'Resume' : 'Play'}
              </Link>
            ) : playTarget.isLoading ? (
              <span aria-hidden className={`${primaryButton} h-11 px-6 text-base opacity-50 sm:px-8`}>
                <PlayIcon className="text-[1.3em]" />
                Play
              </span>
            ) : null}
            <button
              type="button"
              onClick={() => void actions.toggleFavorite()}
              aria-label={actions.favorite ? 'Remove from My List' : 'Add to My List'}
              title={actions.favorite ? 'Remove from My List' : 'Add to My List'}
              className={`${roundButton} h-11 w-11 text-2xl`}
            >
              {actions.favorite ? <CheckIcon /> : <PlusIcon />}
            </button>
            <button
              type="button"
              onClick={() => void actions.toggleLiked()}
              aria-label={actions.liked ? 'Remove like' : 'Like'}
              title={actions.liked ? 'Remove like' : 'I like this'}
              className={`${roundButton} h-11 w-11 text-xl`}
            >
              <ThumbUpIcon filled={actions.liked} />
            </button>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-10 px-5 pb-12 pt-4 sm:px-12">
        <div className="grid gap-x-8 gap-y-5 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <div>
            <MetaLine item={item} className="text-base" />
            {episodeLabel ? (
              <p className="m-0 mt-3 text-lg font-semibold text-white">{episodeLabel}</p>
            ) : null}
            {item.Overview ? (
              <p className="m-0 mt-4 text-[0.95rem] leading-relaxed text-white">
                {item.Overview}
              </p>
            ) : (
              <p className="m-0 mt-4 text-sm text-[var(--muted)]">No description available.</p>
            )}
            {actions.error ? (
              <p role="alert" className="m-0 mt-3 text-sm text-[var(--danger)]">
                {actions.error}
              </p>
            ) : null}
          </div>

          <div className="flex flex-col gap-2.5 text-sm leading-snug">
            <Fact label="Cast" values={cast} />
            <Fact label="Genres" values={genres} />
            <Fact label={directors.length > 1 ? 'Directors' : 'Director'} values={directors} />
            {episode && item.SeriesId ? (
              <p className="m-0">
                <TitleLink itemId={item.SeriesId} className={textLink}>
                  See all episodes
                </TitleLink>
              </p>
            ) : null}
            {!series ? (
              <p className="m-0">
                <button
                  type="button"
                  onClick={() => void actions.togglePlayed()}
                  disabled={actions.busy === 'played'}
                  className="rounded-sm border-0 bg-transparent p-0 text-sm text-[var(--muted)] underline underline-offset-4 transition-colors duration-200 hover:text-white"
                >
                  {actions.played ? 'Mark as unwatched' : 'Mark as watched'}
                </button>
              </p>
            ) : null}
          </div>
        </div>

        {series ? <SeasonEpisodes userId={userId} seriesId={itemId} /> : null}

        <CastRow people={item.People} />

        {hasSimilar ? (
          <section aria-labelledby="similar-heading">
            <h3 id="similar-heading" className={`${sectionTitle} mb-4`}>
              More Like This
            </h3>
            <MediaGrid
              items={similarQuery.data}
              isLoading={similarQuery.isLoading}
              density="compact"
              skeletonCount={5}
            />
          </section>
        ) : null}
      </div>
    </>
  )
}

function Fact({ label, values }: { label: string; values: string[] }) {
  if (values.length === 0) return null
  return (
    <p className="m-0 text-white">
      <span className="text-[var(--muted)]">{label}: </span>
      {values.join(', ')}
    </p>
  )
}
