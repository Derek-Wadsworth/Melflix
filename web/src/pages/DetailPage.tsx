import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { CastRow } from '../components/CastRow'
import { MediaRow } from '../components/MediaRow'
import { SeasonEpisodes } from '../components/SeasonEpisodes'
import { getBackdropImageUrl, getPrimaryImageUrl } from '../lib/images'
import {
  canResume,
  fetchItem,
  fetchNextUpEpisode,
  fetchSimilarItems,
  formatRating,
  formatRuntime,
  getItemTitle,
  getProgressPercent,
  isPlayableItem,
  isSeriesItem,
} from '../lib/library'

export function DetailPage() {
  const { itemId = '' } = useParams()
  const { session } = useAuth()
  const userId = session!.userId

  const itemQuery = useQuery({
    queryKey: ['library', 'item', userId, itemId],
    queryFn: () => fetchItem(userId, itemId),
    enabled: Boolean(itemId),
  })

  const item = itemQuery.data
  const series = item ? isSeriesItem(item) : false

  const similarQuery = useQuery({
    queryKey: ['library', 'similar', userId, itemId],
    queryFn: () => fetchSimilarItems(userId, itemId),
    enabled: Boolean(itemId) && itemQuery.isSuccess,
  })

  const nextUpQuery = useQuery({
    queryKey: ['library', 'next-up', userId, itemId],
    queryFn: () => fetchNextUpEpisode(userId, itemId),
    enabled: Boolean(itemId) && series,
  })

  const playTargetId = useMemo(() => {
    if (!item) return null
    if (isPlayableItem(item)) return item.Id ?? null
    if (series) return nextUpQuery.data?.Id ?? null
    return null
  }, [item, series, nextUpQuery.data])

  const resumeTarget = useMemo(() => {
    if (!item) return null
    if (isPlayableItem(item) && canResume(item)) return item
    if (series && nextUpQuery.data && canResume(nextUpQuery.data)) return nextUpQuery.data
    return null
  }, [item, series, nextUpQuery.data])

  if (itemQuery.isLoading) {
    return <div className="px-6 py-16 text-[var(--muted)]">Loading title…</div>
  }

  if (itemQuery.isError || !item) {
    return (
      <div className="px-6 py-16">
        <p className="text-[var(--danger)]">Couldn’t find that title.</p>
        <Link to="/library" className="mt-4 inline-block text-[var(--brand)]">
          Back to library
        </Link>
      </div>
    )
  }

  const title = getItemTitle(item)
  const poster = getPrimaryImageUrl(item, 480)
  const backdrop = getBackdropImageUrl(item)
  const runtime = formatRuntime(item.RunTimeTicks)
  const rating = formatRating(item)
  const progress = getProgressPercent(item)
  const genres = item.Genres ?? []
  const metaBits = [
    item.ProductionYear?.toString(),
    runtime,
    rating ? `★ ${rating}` : null,
    item.OfficialRating && rating !== item.OfficialRating ? item.OfficialRating : null,
  ].filter(Boolean)

  return (
    <div className="pb-16">
      <div className="relative min-h-[min(70vh,32rem)] overflow-hidden">
        {backdrop ? (
          <img
            src={backdrop}
            alt=""
            className="absolute inset-0 h-full w-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 bg-[linear-gradient(160deg,#2a221c,#0e0c0b)]" />
        )}
        <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(12,10,9,0.94)_8%,rgba(12,10,9,0.55)_55%,rgba(12,10,9,0.25)_100%)]" />
        <div className="absolute inset-0 bg-[linear-gradient(0deg,var(--bg)_0%,transparent_45%)]" />

        <div className="relative z-10 mx-auto flex max-w-6xl flex-col gap-8 px-6 pb-10 pt-24 sm:flex-row sm:items-end">
          <div className="w-40 shrink-0 overflow-hidden rounded-md shadow-lg ring-1 ring-[var(--border)] sm:w-52">
            {poster ? (
              <img src={poster} alt="" className="aspect-[2/3] w-full object-cover" />
            ) : (
              <div className="aspect-[2/3] bg-[var(--surface)]" />
            )}
          </div>

          <div className="min-w-0 flex-1 pb-1">
            <p className="text-xs uppercase tracking-[0.2em] text-[var(--brand)]">
              {item.Type}
              {item.SeriesName ? ` · ${item.SeriesName}` : ''}
            </p>
            <h1 className="mt-2 font-[family-name:var(--font-display)] text-4xl leading-tight text-[var(--text-strong)] sm:text-5xl">
              {title}
            </h1>

            {metaBits.length > 0 ? (
              <p className="mt-3 text-sm text-[var(--muted)]">{metaBits.join(' · ')}</p>
            ) : null}

            {genres.length > 0 ? (
              <p className="mt-2 text-sm text-[var(--muted)]">{genres.join(' · ')}</p>
            ) : null}

            {item.Overview ? (
              <p className="mt-4 max-w-2xl text-[var(--muted)] sm:line-clamp-5">{item.Overview}</p>
            ) : null}

            {progress != null ? (
              <div className="mt-4 max-w-md">
                <div className="mb-1 flex justify-between text-xs text-[var(--muted)]">
                  <span>Continue watching</span>
                  <span>{Math.round(progress)}%</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-black/40">
                  <div className="h-full bg-[var(--brand)]" style={{ width: `${progress}%` }} />
                </div>
              </div>
            ) : null}

            <div className="mt-6 flex flex-wrap gap-3">
              {playTargetId ? (
                <Link
                  to={`/watch/${playTargetId}`}
                  className="rounded-md bg-[var(--brand)] px-5 py-2.5 text-sm font-medium text-[var(--brand-ink)] no-underline transition hover:brightness-110"
                >
                  Play
                </Link>
              ) : series && nextUpQuery.isLoading ? (
                <span className="rounded-md bg-[var(--surface)] px-5 py-2.5 text-sm text-[var(--muted)]">
                  Finding episode…
                </span>
              ) : null}

              {resumeTarget?.Id ? (
                <Link
                  to={`/watch/${resumeTarget.Id}`}
                  className="rounded-md border border-[var(--border)] bg-black/35 px-5 py-2.5 text-sm text-[var(--text)] no-underline backdrop-blur-sm transition hover:border-[var(--brand)]"
                >
                  Resume
                </Link>
              ) : null}

              <Link
                to="/library"
                className="rounded-md border border-transparent px-4 py-2.5 text-sm text-[var(--muted)] no-underline transition hover:text-[var(--text)]"
              >
                ← Library
              </Link>
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto flex max-w-6xl flex-col gap-12 px-6 pt-4">
        <CastRow people={item.People} />

        {series ? <SeasonEpisodes userId={userId} seriesId={item.Id!} /> : null}

        <MediaRow
          title="More like this"
          items={similarQuery.data}
          isLoading={similarQuery.isLoading}
          isError={similarQuery.isError}
          emptyLabel="No similar titles in your library yet."
          hideWhenEmpty={false}
        />
      </div>
    </div>
  )
}
