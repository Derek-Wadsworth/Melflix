import { getGenresApi } from '@jellyfin/sdk/lib/utils/api/genres-api'
import { getItemsApi } from '@jellyfin/sdk/lib/utils/api/items-api'
import { getLibraryApi } from '@jellyfin/sdk/lib/utils/api/library-api'
import { getPlaystateApi } from '@jellyfin/sdk/lib/utils/api/playstate-api'
import { getTvShowsApi } from '@jellyfin/sdk/lib/utils/api/tv-shows-api'
import { getUserLibraryApi } from '@jellyfin/sdk/lib/utils/api/user-library-api'
import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind'
import { ItemFilter } from '@jellyfin/sdk/lib/generated-client/models/item-filter'
import { ItemFields } from '@jellyfin/sdk/lib/generated-client/models/item-fields'
import { ItemSortBy } from '@jellyfin/sdk/lib/generated-client/models/item-sort-by'
import { SortOrder } from '@jellyfin/sdk/lib/generated-client/models/sort-order'
import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto'
import type { UserItemDataDto } from '@jellyfin/sdk/lib/generated-client/models/user-item-data-dto'
import { getJellyfinApi } from './jellyfin'

const SEARCH_TYPES = [
  BaseItemKind.Movie,
  BaseItemKind.Series,
  BaseItemKind.Episode,
  BaseItemKind.Video,
]

const DETAIL_FIELDS = [
  ItemFields.Overview,
  ItemFields.Genres,
  ItemFields.People,
  ItemFields.PrimaryImageAspectRatio,
  ItemFields.MediaSources,
  ItemFields.DateCreated,
  ItemFields.ChildCount,
]

export type LibraryKind = 'Movie' | 'Series' | 'Video' | 'all'

export type LibrarySort =
  | 'DateCreated'
  | 'SortName'
  | 'PremiereDate'
  | 'CommunityRating'
  | 'ProductionYear'

const SORT_MAP: Record<
  LibrarySort,
  { sortBy: typeof ItemSortBy[keyof typeof ItemSortBy]; sortOrder: typeof SortOrder[keyof typeof SortOrder] }
> = {
  DateCreated: { sortBy: ItemSortBy.DateCreated, sortOrder: SortOrder.Descending },
  SortName: { sortBy: ItemSortBy.SortName, sortOrder: SortOrder.Ascending },
  PremiereDate: { sortBy: ItemSortBy.PremiereDate, sortOrder: SortOrder.Descending },
  CommunityRating: { sortBy: ItemSortBy.CommunityRating, sortOrder: SortOrder.Descending },
  ProductionYear: { sortBy: ItemSortBy.ProductionYear, sortOrder: SortOrder.Descending },
}

function includeTypes(kind: LibraryKind): Array<typeof BaseItemKind[keyof typeof BaseItemKind]> | undefined {
  if (kind === 'all') return [BaseItemKind.Movie, BaseItemKind.Series, BaseItemKind.Video]
  return [BaseItemKind[kind]]
}

export async function fetchResumeItems(userId: string, limit = 16): Promise<BaseItemDto[]> {
  const { data } = await getItemsApi(getJellyfinApi()).getResumeItems({
    userId,
    limit,
    fields: DETAIL_FIELDS,
    enableUserData: true,
    enableImages: true,
  })
  return data.Items ?? []
}

export async function fetchLatestItems(userId: string, limit = 16): Promise<BaseItemDto[]> {
  const { data } = await getUserLibraryApi(getJellyfinApi()).getLatestMedia({
    userId,
    limit,
    fields: DETAIL_FIELDS,
    enableImages: true,
    enableUserData: true,
    includeItemTypes: [BaseItemKind.Movie, BaseItemKind.Series, BaseItemKind.Video],
  })
  return data ?? []
}

export async function fetchItemsByKind(
  userId: string,
  kind: LibraryKind,
  options: {
    limit?: number
    startIndex?: number
    sort?: LibrarySort
    genre?: string
  } = {},
): Promise<{ items: BaseItemDto[]; total: number }> {
  const sort = SORT_MAP[options.sort ?? 'DateCreated']
  const { data } = await getItemsApi(getJellyfinApi()).getItems({
    userId,
    recursive: true,
    includeItemTypes: includeTypes(kind),
    sortBy: [sort.sortBy],
    sortOrder: [sort.sortOrder],
    limit: options.limit ?? 24,
    startIndex: options.startIndex ?? 0,
    fields: DETAIL_FIELDS,
    enableUserData: true,
    enableImages: true,
    genres: options.genre ? [options.genre] : undefined,
  })

  return {
    items: data.Items ?? [],
    total: data.TotalRecordCount ?? data.Items?.length ?? 0,
  }
}

export async function fetchGenres(userId: string): Promise<string[]> {
  const { data } = await getGenresApi(getJellyfinApi()).getGenres({
    userId,
    sortBy: [ItemSortBy.SortName],
    sortOrder: [SortOrder.Ascending],
  })
  return (data.Items ?? [])
    .map((genre) => genre.Name)
    .filter((name): name is string => Boolean(name))
}

export async function fetchItem(userId: string, itemId: string): Promise<BaseItemDto> {
  const { data } = await getUserLibraryApi(getJellyfinApi()).getItem({
    userId,
    itemId,
  })
  return data
}

export async function fetchSimilarItems(
  userId: string,
  itemId: string,
  limit = 16,
): Promise<BaseItemDto[]> {
  const { data } = await getLibraryApi(getJellyfinApi()).getSimilarItems({
    itemId,
    userId,
    limit,
    fields: DETAIL_FIELDS,
  })
  return data.Items ?? []
}

export async function fetchSeasons(
  userId: string,
  seriesId: string,
): Promise<BaseItemDto[]> {
  const { data } = await getTvShowsApi(getJellyfinApi()).getSeasons({
    seriesId,
    userId,
    fields: DETAIL_FIELDS,
    enableUserData: true,
    enableImages: true,
  })
  return data.Items ?? []
}

export async function fetchEpisodes(
  userId: string,
  seriesId: string,
  seasonId: string,
): Promise<BaseItemDto[]> {
  const { data } = await getTvShowsApi(getJellyfinApi()).getEpisodes({
    seriesId,
    userId,
    seasonId,
    fields: DETAIL_FIELDS,
    enableUserData: true,
    enableImages: true,
  })
  return data.Items ?? []
}

export async function fetchNextUpEpisode(
  userId: string,
  seriesId: string,
): Promise<BaseItemDto | null> {
  const { data } = await getTvShowsApi(getJellyfinApi()).getNextUp({
    userId,
    seriesId,
    limit: 1,
    fields: DETAIL_FIELDS,
    enableUserData: true,
    enableImages: true,
  })
  return data.Items?.[0] ?? null
}

/**
 * Episode to start when "Play" is pressed on a series: the next unwatched
 * episode, or the very first one when everything has been watched.
 */
export async function fetchSeriesPlayTarget(
  userId: string,
  seriesId: string,
): Promise<BaseItemDto | null> {
  const nextUp = await fetchNextUpEpisode(userId, seriesId)
  if (nextUp) return nextUp

  const { data } = await getTvShowsApi(getJellyfinApi()).getEpisodes({
    seriesId,
    userId,
    limit: 1,
    fields: DETAIL_FIELDS,
    enableUserData: true,
    enableImages: true,
  })
  return data.Items?.[0] ?? null
}

/** Most recently played movie/show/video, used for "Because you watched…". */
export async function fetchLastPlayedItem(userId: string): Promise<BaseItemDto | null> {
  const { data } = await getItemsApi(getJellyfinApi()).getItems({
    userId,
    recursive: true,
    includeItemTypes: [BaseItemKind.Movie, BaseItemKind.Episode, BaseItemKind.Video],
    filters: [ItemFilter.IsPlayed],
    sortBy: [ItemSortBy.DatePlayed],
    sortOrder: [SortOrder.Descending],
    limit: 1,
    fields: DETAIL_FIELDS,
    enableUserData: true,
    enableImages: true,
  })
  return data.Items?.[0] ?? null
}

/** Personal thumbs-up (Jellyfin "Likes"). Pass false to clear it. */
export async function setItemLiked(
  userId: string,
  itemId: string,
  liked: boolean,
): Promise<UserItemDataDto> {
  const api = getUserLibraryApi(getJellyfinApi())
  const { data } = liked
    ? await api.updateUserItemRating({ userId, itemId, likes: true })
    : await api.deleteUserItemRating({ userId, itemId })
  return data
}

export function isLikedItem(item: BaseItemDto): boolean {
  return item.UserData?.Likes === true
}

export async function searchItems(
  userId: string,
  searchTerm: string,
  limit = 24,
): Promise<BaseItemDto[]> {
  const trimmed = searchTerm.trim()
  if (!trimmed) return []

  const { data } = await getItemsApi(getJellyfinApi()).getItems({
    userId,
    searchTerm: trimmed,
    recursive: true,
    includeItemTypes: SEARCH_TYPES,
    limit,
    fields: DETAIL_FIELDS,
    enableUserData: true,
    enableImages: true,
    sortBy: [ItemSortBy.SortName],
    sortOrder: [SortOrder.Ascending],
  })
  return data.Items ?? []
}

export async function fetchFavoriteItems(
  userId: string,
  limit = 60,
): Promise<BaseItemDto[]> {
  const { data } = await getItemsApi(getJellyfinApi()).getItems({
    userId,
    recursive: true,
    includeItemTypes: [BaseItemKind.Movie, BaseItemKind.Series, BaseItemKind.Video],
    filters: [ItemFilter.IsFavorite],
    sortBy: [ItemSortBy.SortName],
    sortOrder: [SortOrder.Ascending],
    limit,
    fields: DETAIL_FIELDS,
    enableUserData: true,
    enableImages: true,
  })
  return data.Items ?? []
}

export async function setItemFavorite(
  userId: string,
  itemId: string,
  isFavorite: boolean,
): Promise<UserItemDataDto> {
  const api = getUserLibraryApi(getJellyfinApi())
  const { data } = isFavorite
    ? await api.markFavoriteItem({ userId, itemId })
    : await api.unmarkFavoriteItem({ userId, itemId })
  return data
}

export async function setItemPlayed(
  userId: string,
  itemId: string,
  played: boolean,
): Promise<UserItemDataDto> {
  const api = getPlaystateApi(getJellyfinApi())
  const { data } = played
    ? await api.markPlayedItem({ userId, itemId })
    : await api.markUnplayedItem({ userId, itemId })
  return data
}

export function isFavoriteItem(item: BaseItemDto): boolean {
  return Boolean(item.UserData?.IsFavorite)
}

export function isPlayedItem(item: BaseItemDto): boolean {
  return Boolean(item.UserData?.Played)
}

export function getItemTitle(item: BaseItemDto): string {
  if (item.Type === BaseItemKind.Episode) {
    const show = item.SeriesName ?? 'Episode'
    const ep = item.IndexNumber != null ? `E${item.IndexNumber}` : item.Name
    return `${show} · ${ep}`
  }
  return item.Name ?? 'Untitled'
}

export function getProgressPercent(item: BaseItemDto): number | null {
  const ticks = item.UserData?.PlaybackPositionTicks
  const runtime = item.RunTimeTicks
  if (!ticks || !runtime || runtime <= 0) return null
  return Math.min(100, Math.max(0, (ticks / runtime) * 100))
}

export function canResume(item: BaseItemDto): boolean {
  return (item.UserData?.PlaybackPositionTicks ?? 0) > 0
}

export function isPlayableItem(item: BaseItemDto): boolean {
  return (
    item.Type === BaseItemKind.Movie ||
    item.Type === BaseItemKind.Episode ||
    item.Type === BaseItemKind.Video
  )
}

export function isSeriesItem(item: BaseItemDto): boolean {
  return item.Type === BaseItemKind.Series
}

/** Format Jellyfin RunTimeTicks as h:mm or m min. */
export function formatRuntime(runTimeTicks?: number | null): string | null {
  if (!runTimeTicks || runTimeTicks <= 0) return null
  const totalMinutes = Math.round(runTimeTicks / 10_000_000 / 60)
  if (totalMinutes < 60) return `${totalMinutes} min`
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  return minutes === 0 ? `${hours}h` : `${hours}h ${minutes}m`
}

export function formatRating(item: BaseItemDto): string | null {
  if (item.CommunityRating != null) return item.CommunityRating.toFixed(1)
  if (item.CriticRating != null) return `${item.CriticRating}%`
  if (item.OfficialRating) return item.OfficialRating
  return null
}
