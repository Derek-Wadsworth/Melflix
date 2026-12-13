import { useQuery } from '@tanstack/react-query'
import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto'
import { useAuth } from '../auth/AuthContext'
import {
  canResume,
  fetchSeriesPlayTarget,
  isPlayableItem,
  isSeriesItem,
} from '../lib/library'

export type PlayTarget = {
  /** Item id to send to /watch, or null when nothing is playable (yet). */
  targetId: string | null
  /** True when playback will pick up part-way through. */
  resuming: boolean
  isLoading: boolean
}

/**
 * What "Play" should start for an item: the item itself for movies, episodes
 * and videos, or the next episode for a series.
 */
export function usePlayTarget(item: BaseItemDto | undefined, enabled = true): PlayTarget {
  const { session } = useAuth()
  const userId = session!.userId
  const seriesId = item && isSeriesItem(item) ? item.Id : undefined

  const episodeQuery = useQuery({
    queryKey: ['library', 'series-play-target', userId, seriesId],
    queryFn: () => fetchSeriesPlayTarget(userId, seriesId!),
    enabled: enabled && Boolean(seriesId),
  })

  if (!item) return { targetId: null, resuming: false, isLoading: false }

  if (isPlayableItem(item)) {
    return { targetId: item.Id ?? null, resuming: canResume(item), isLoading: false }
  }

  if (seriesId) {
    const episode = episodeQuery.data
    return {
      targetId: episode?.Id ?? null,
      resuming: episode ? canResume(episode) : false,
      isLoading: episodeQuery.isLoading,
    }
  }

  return { targetId: null, resuming: false, isLoading: false }
}
