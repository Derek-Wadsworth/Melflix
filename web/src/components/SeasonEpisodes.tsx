import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto'
import { getWideImage } from '../lib/images'
import {
  fetchEpisodes,
  fetchSeasons,
  formatRuntime,
  getProgressPercent,
  isPlayedItem,
} from '../lib/library'
import { sectionTitle, selectField } from '../lib/styles'
import { Artwork } from './Artwork'
import { CheckIcon, PlayIcon } from './icons'

type SeasonEpisodesProps = {
  userId: string
  seriesId: string
}

/** Episode list for a show, with a season picker. Each row plays its episode. */
export function SeasonEpisodes({ userId, seriesId }: SeasonEpisodesProps) {
  const seasonsQuery = useQuery({
    queryKey: ['library', 'seasons', userId, seriesId],
    queryFn: () => fetchSeasons(userId, seriesId),
  })

  const seasons = seasonsQuery.data ?? []
  const [pickedSeasonId, setPickedSeasonId] = useState('')
  const seasonId = seasons.some((season) => season.Id === pickedSeasonId)
    ? pickedSeasonId
    : (seasons[0]?.Id ?? '')

  const episodesQuery = useQuery({
    queryKey: ['library', 'episodes', userId, seriesId, seasonId],
    queryFn: () => fetchEpisodes(userId, seriesId, seasonId),
    enabled: Boolean(seasonId),
  })

  const loading = seasonsQuery.isLoading || (Boolean(seasonId) && episodesQuery.isLoading)

  return (
    <section aria-labelledby="episodes-heading">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h3 id="episodes-heading" className={sectionTitle}>
          Episodes
        </h3>
        {seasons.length > 1 ? (
          <select
            aria-label="Season"
            value={seasonId}
            onChange={(event) => setPickedSeasonId(event.target.value)}
            className={selectField}
          >
            {seasons.map((season) => (
              <option key={season.Id} value={season.Id ?? ''}>
                {season.Name ?? `Season ${season.IndexNumber ?? ''}`}
              </option>
            ))}
          </select>
        ) : seasons.length === 1 ? (
          <p className="m-0 text-sm font-medium text-[var(--text)]">
            {seasons[0].Name ?? 'Season 1'}
          </p>
        ) : null}
      </div>

      {loading ? (
        <ul className="m-0 list-none p-0" aria-busy="true" aria-label="Loading episodes">
          {Array.from({ length: 4 }, (_, index) => (
            <li
              key={index}
              aria-hidden
              className="flex items-center gap-4 border-b border-white/10 px-2 py-4 sm:px-4"
            >
              <div className="skeleton aspect-video w-28 shrink-0 rounded-[4px] sm:w-36" />
              <div className="flex-1">
                <div className="skeleton h-3.5 w-2/5 rounded-sm" />
                <div className="skeleton mt-3 h-3 w-full rounded-sm" />
                <div className="skeleton mt-2 h-3 w-3/4 rounded-sm" />
              </div>
            </li>
          ))}
        </ul>
      ) : seasonsQuery.isError || episodesQuery.isError ? (
        <p className="m-0 text-sm text-[var(--danger)]">Couldn’t load episodes.</p>
      ) : (episodesQuery.data?.length ?? 0) === 0 ? (
        <p className="m-0 text-sm text-[var(--muted)]">No episodes found for this show yet.</p>
      ) : (
        <ol className="m-0 list-none border-t border-white/10 p-0">
          {episodesQuery.data!.map((episode, index) => (
            <EpisodeRow key={episode.Id} episode={episode} fallbackNumber={index + 1} />
          ))}
        </ol>
      )}
    </section>
  )
}

function EpisodeRow({
  episode,
  fallbackNumber,
}: {
  episode: BaseItemDto
  fallbackNumber: number
}) {
  const image = getWideImage(episode, 400)
  const watched = isPlayedItem(episode)
  const progress = watched ? null : getProgressPercent(episode)
  const runtime = formatRuntime(episode.RunTimeTicks)
  const number = episode.IndexNumber ?? fallbackNumber
  const name = episode.Name ?? `Episode ${number}`

  return (
    <li className="border-b border-white/10">
      <Link
        to={`/watch/${episode.Id}`}
        aria-label={`Play episode ${number}: ${name}${watched ? ' (watched)' : ''}`}
        className="group/episode flex items-center gap-3 rounded-[4px] px-2 py-4 no-underline transition-colors duration-200 hover:bg-white/5 focus-visible:outline-offset-[-2px] sm:gap-4 sm:px-4"
      >
        <span className="hidden w-7 shrink-0 text-center text-xl text-[var(--muted)] sm:block">
          {number}
        </span>

        <span className="relative block aspect-video w-28 shrink-0 overflow-hidden rounded-[4px] bg-[var(--surface-2)] sm:w-36">
          {image ? (
            <Artwork url={image.url} fit={image.kind === 'poster' ? 'frame' : 'cover'} />
          ) : null}
          <span className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition-opacity duration-200 group-hover/episode:opacity-100 group-focus-visible/episode:opacity-100">
            <span className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-white bg-black/50 text-base text-white">
              <PlayIcon />
            </span>
          </span>
          {progress != null ? (
            <span className="absolute inset-x-0 bottom-0 h-[3px] bg-white/30">
              <span
                className="block h-full bg-[var(--brand)]"
                style={{ width: `${Math.max(progress, 2)}%` }}
              />
            </span>
          ) : null}
        </span>

        <span className="block min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-3">
            <span className="min-w-0 truncate text-sm font-semibold text-white sm:text-base">
              <span className="sm:hidden">{number}. </span>
              {name}
            </span>
            <span className="flex shrink-0 items-center gap-1.5 text-sm text-[var(--text)]">
              {watched ? <CheckIcon className="text-[var(--brand)]" strokeWidth={3} /> : null}
              {runtime}
            </span>
          </span>
          {episode.Overview ? (
            <span className="mt-1.5 line-clamp-2 text-sm leading-snug text-[var(--muted)] sm:line-clamp-3">
              {episode.Overview}
            </span>
          ) : null}
        </span>
      </Link>
    </li>
  )
}
