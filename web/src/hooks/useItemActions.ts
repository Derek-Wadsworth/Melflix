import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto'
import { useAuth } from '../auth/AuthContext'
import {
  isFavoriteItem,
  isLikedItem,
  isPlayedItem,
  setItemFavorite,
  setItemLiked,
  setItemPlayed,
} from '../lib/library'

type ActionKind = 'favorite' | 'liked' | 'played'

const FAILURE: Record<ActionKind, string> = {
  favorite: 'Couldn’t update My List.',
  liked: 'Couldn’t save your rating.',
  played: 'Couldn’t update watched status.',
}

/**
 * My List / like / watched toggles for a title. Updates optimistically so the
 * button responds instantly, then refreshes library queries from Jellyfin.
 */
export function useItemActions(item: BaseItemDto | undefined) {
  const { session } = useAuth()
  const userId = session!.userId
  const queryClient = useQueryClient()
  const itemId = item?.Id

  // Optimistic values, remembered per item so a recycled component can't leak them.
  const [optimistic, setOptimistic] = useState<{
    itemId?: string
    values: Partial<Record<ActionKind, boolean>>
  }>({ values: {} })
  const [busy, setBusy] = useState<ActionKind | null>(null)
  const [error, setError] = useState<string | null>(null)

  const overrides = optimistic.itemId === itemId ? optimistic.values : {}
  const favorite = overrides.favorite ?? (item ? isFavoriteItem(item) : false)
  const liked = overrides.liked ?? (item ? isLikedItem(item) : false)
  const played = overrides.played ?? (item ? isPlayedItem(item) : false)

  async function run(kind: ActionKind, next: boolean, action: (id: string) => Promise<unknown>) {
    if (!itemId || busy) return
    setError(null)
    setBusy(kind)
    setOptimistic({ itemId, values: { ...overrides, [kind]: next } })
    try {
      await action(itemId)
      void queryClient.invalidateQueries({ queryKey: ['library'] })
    } catch {
      setOptimistic({ itemId, values: { ...overrides, [kind]: !next } })
      setError(FAILURE[kind])
    } finally {
      setBusy(null)
    }
  }

  return {
    favorite,
    liked,
    played,
    busy,
    error,
    toggleFavorite: () =>
      run('favorite', !favorite, (id) => setItemFavorite(userId, id, !favorite)),
    toggleLiked: () => run('liked', !liked, (id) => setItemLiked(userId, id, !liked)),
    togglePlayed: () => run('played', !played, (id) => setItemPlayed(userId, id, !played)),
  }
}
