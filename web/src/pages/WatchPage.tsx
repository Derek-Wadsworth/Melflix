import { useQuery } from '@tanstack/react-query'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind'
import { useAuth } from '../auth/AuthContext'
import { VideoPlayer } from '../components/player/VideoPlayer'
import { useWatchTogether } from '../hooks/useWatchTogether'
import { fetchEpisodes, fetchItem } from '../lib/library'

export function WatchPage() {
  const { itemId = '' } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const { session } = useAuth()
  const userId = session!.userId

  const itemQuery = useQuery({
    queryKey: ['library', 'item', userId, itemId],
    queryFn: () => fetchItem(userId, itemId),
    enabled: Boolean(itemId),
  })

  const item = itemQuery.data
  const isEpisode = item?.Type === BaseItemKind.Episode
  const canPlay =
    item?.Type === BaseItemKind.Movie ||
    item?.Type === BaseItemKind.Episode ||
    item?.Type === BaseItemKind.Video

  const watchTogether = useWatchTogether({
    itemId,
    enabled: Boolean(itemId && canPlay),
  })

  const nextEpisodeQuery = useQuery({
    queryKey: ['library', 'next-episode', userId, item?.SeriesId, item?.SeasonId, item?.IndexNumber],
    queryFn: async () => {
      if (!item?.SeriesId || !item.SeasonId || item.IndexNumber == null) return null
      const episodes = await fetchEpisodes(userId, item.SeriesId, item.SeasonId)
      const nextInSeason = episodes.find(
        (episode) => (episode.IndexNumber ?? -1) > (item.IndexNumber ?? -1),
      )
      return nextInSeason ?? null
    },
    enabled: Boolean(isEpisode && item?.SeriesId && item.SeasonId && item.IndexNumber != null),
  })

  if (itemQuery.isLoading) {
    return (
      <div className="flex h-svh items-center justify-center bg-black text-[var(--muted)]">
        Preparing playback…
      </div>
    )
  }

  if (itemQuery.isError || !item?.Id) {
    return (
      <div className="flex h-svh flex-col items-center justify-center gap-4 bg-black px-6">
        <p className="text-[var(--danger)]">Couldn’t open that title for playback.</p>
        <Link to="/" className="text-[var(--brand)]">
          Back home
        </Link>
      </div>
    )
  }

  if (!canPlay) {
    return (
      <div className="flex h-svh flex-col items-center justify-center gap-4 bg-black px-6 text-center">
        <p className="text-[var(--muted)]">This item type can’t be played directly.</p>
        <Link to={`/title/${item.Id}`} className="text-[var(--brand)]">
          Open details
        </Link>
      </div>
    )
  }

  return (
    <VideoPlayer
      userId={userId}
      item={item}
      nextEpisode={nextEpisodeQuery.data}
      watchTogether={watchTogether}
      onNextEpisode={() => {
        if (nextEpisodeQuery.data?.Id) {
          navigate(`/watch/${nextEpisodeQuery.data.Id}`, { replace: true })
        }
      }}
      onBack={() => {
        // Return to wherever playback was started from (row, preview or detail modal).
        if (location.key !== 'default') navigate(-1)
        else navigate('/', { replace: true })
      }}
    />
  )
}
