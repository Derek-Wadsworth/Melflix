import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto'
import { getThumbImageUrl } from '../lib/images'
import { fetchEpisodes, fetchSeasons, formatRuntime } from '../lib/library'

type SeasonEpisodesProps = {
  userId: string
  seriesId: string
}

export function SeasonEpisodes({ userId, seriesId }: SeasonEpisodesProps) {
  const seasonsQuery = useQuery({
    queryKey: ['library', 'seasons', userId, seriesId],
    queryFn: () => fetchSeasons(userId, seriesId),
  })

  const seasons = seasonsQuery.data ?? []
  const [seasonId, setSeasonId] = useState<string>('')

  useEffect(() => {
    if (!seasonId && seasons[0]?.Id) {
      setSeasonId(seasons[0].Id)
    }
  }, [seasons, seasonId])

  const episodesQuery = useQuery({
    queryKey: ['library', 'episodes', userId, seriesId, seasonId],
    queryFn: () => fetchEpisodes(userId, seriesId, seasonId),
    enabled: Boolean(seasonId),
  })

  if (seasonsQuery.isLoading) {
    return <p className="text-sm text-[var(--muted)]">Loading seasons…</p>
  }

  if (seasonsQuery.isError || seasons.length === 0) {
    return (
      <p className="text-sm text-[var(--muted)]">
        No seasons found for this show yet.
      </p>
    )
  }

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <h2 className="font-[family-name:var(--font-display)] text-2xl text-[var(--text-strong)]">
          Episodes
        </h2>
        <label className="flex flex-col gap-1 text-xs text-[var(--muted)]">
          Season
          <select
            value={seasonId}
            onChange={(event) => setSeasonId(event.target.value)}
            className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)]"
          >
            {seasons.map((season) => (
              <option key={season.Id} value={season.Id}>
                {season.Name ?? `Season ${season.IndexNumber ?? ''}`}
              </option>
            ))}
          </select>
        </label>
      </div>

      {episodesQuery.isLoading ? (
        <p className="text-sm text-[var(--muted)]">Loading episodes…</p>
      ) : episodesQuery.isError ? (
        <p className="text-sm text-[var(--danger)]">Couldn’t load episodes.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {(episodesQuery.data ?? []).map((episode) => (
            <EpisodeRow key={episode.Id} episode={episode} />
          ))}
        </ul>
      )}
    </section>
  )
}

function EpisodeRow({ episode }: { episode: BaseItemDto }) {
  const thumb = getThumbImageUrl(episode, 360)
  const watched = Boolean(episode.UserData?.Played)
  const progressTicks = episode.UserData?.PlaybackPositionTicks ?? 0
  const runtime = formatRuntime(episode.RunTimeTicks)
  const label =
    episode.IndexNumber != null
      ? `${episode.IndexNumber}. ${episode.Name ?? 'Episode'}`
      : (episode.Name ?? 'Episode')

  return (
    <li>
      <Link
        to={`/title/${episode.Id}`}
        className="flex gap-3 rounded-md border border-[var(--border)] bg-[color-mix(in_srgb,var(--surface)_70%,transparent)] p-2 no-underline transition hover:border-[var(--brand)] sm:gap-4 sm:p-3"
      >
        <div className="relative w-36 shrink-0 overflow-hidden rounded bg-[var(--bg)] sm:w-44">
          <div className="aspect-video">
            {thumb ? (
              <img src={thumb} alt="" className="h-full w-full object-cover" loading="lazy" />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-xs text-[var(--muted)]">
                No image
              </div>
            )}
          </div>
          {watched ? (
            <span className="absolute right-1.5 top-1.5 rounded bg-black/70 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-[var(--text)]">
              Watched
            </span>
          ) : null}
          {progressTicks > 0 && !watched ? (
            <div className="absolute inset-x-0 bottom-0 h-1 bg-black/50">
              <div
                className="h-full bg-[var(--brand)]"
                style={{
                  width: `${Math.min(
                    100,
                    ((progressTicks / (episode.RunTimeTicks || 1)) * 100) || 0,
                  )}%`,
                }}
              />
            </div>
          ) : null}
        </div>

        <div className="min-w-0 flex-1 py-0.5">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <p className="font-medium text-[var(--text-strong)]">{label}</p>
            {runtime ? <span className="text-xs text-[var(--muted)]">{runtime}</span> : null}
          </div>
          {episode.Overview ? (
            <p className="mt-1 line-clamp-2 text-sm text-[var(--muted)]">{episode.Overview}</p>
          ) : null}
        </div>
      </Link>
    </li>
  )
}
