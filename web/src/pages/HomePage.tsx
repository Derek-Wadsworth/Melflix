import { useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind'
import { useAuth } from '../auth/AuthContext'
import { Hero } from '../components/Hero'
import { MediaRow } from '../components/MediaRow'
import { YouTubeRow } from '../components/YouTubeRow'
import {
  fetchItemsByKind,
  fetchLastPlayedItem,
  fetchLatestItems,
  fetchResumeItems,
  fetchSimilarItems,
} from '../lib/library'
import { LIBRARY_CATEGORIES, itemsForCategory } from '../lib/libraryCategories'
import { rememberWallPosters } from '../lib/signInWall'
import {
  YOUTUBE_CHANNELS,
  fetchChannelVideos,
  type YouTubeChannel,
} from '../lib/youtube'

export function HomePage() {
  const { session } = useAuth()
  const userId = session!.userId

  const resumeQuery = useQuery({
    queryKey: ['library', 'resume', userId],
    queryFn: () => fetchResumeItems(userId),
  })

  const latestQuery = useQuery({
    queryKey: ['library', 'latest', userId],
    queryFn: () => fetchLatestItems(userId),
  })

  const moviesQuery = useQuery({
    queryKey: ['library', 'movies', userId],
    queryFn: () => fetchItemsByKind(userId, 'Movie', { limit: 24 }),
  })

  const showsQuery = useQuery({
    queryKey: ['library', 'shows', userId],
    queryFn: () => fetchItemsByKind(userId, 'Series', { limit: 24 }),
  })

  const homeVideosQuery = useQuery({
    queryKey: ['library', 'home-videos', userId],
    queryFn: () => fetchItemsByKind(userId, 'Video', { limit: 24 }),
  })

  const catalogQuery = useQuery({
    queryKey: ['library', 'catalog', userId],
    queryFn: () => fetchItemsByKind(userId, 'all', { limit: 100, sort: 'SortName' }),
  })

  useEffect(() => {
    if (catalogQuery.data) rememberWallPosters(catalogQuery.data.items)
  }, [catalogQuery.data])

  const featured =
    latestQuery.data?.[0] ??
    moviesQuery.data?.items[0] ??
    homeVideosQuery.data?.items[0] ??
    showsQuery.data?.items[0]

  const heroLoading =
    !featured &&
    (latestQuery.isLoading ||
      moviesQuery.isLoading ||
      homeVideosQuery.isLoading ||
      showsQuery.isLoading)

  const heroError =
    latestQuery.isError &&
    moviesQuery.isError &&
    homeVideosQuery.isError &&
    showsQuery.isError

  return (
    <div className="pb-16">
      <Hero item={featured} isLoading={heroLoading} isError={heroError} />

      {/* Rows ride up over the hero's faded bottom edge on wide screens. */}
      <div className="relative z-10 mt-6 flex flex-col gap-[clamp(1.75rem,3vw,3rem)] sm:-mt-[clamp(2rem,7vw,7rem)]">
        <MediaRow
          title="Continue Watching"
          items={resumeQuery.data}
          isLoading={resumeQuery.isLoading}
          isError={resumeQuery.isError}
        />
        <MediaRow
          title="Recently Added"
          items={latestQuery.data}
          isLoading={latestQuery.isLoading}
          isError={latestQuery.isError}
        />
        {LIBRARY_CATEGORIES.map((category) => (
          <MediaRow
            key={category.id}
            title={category.name}
            shape="poster"
            items={itemsForCategory(catalogQuery.data?.items ?? [], category)}
            isLoading={catalogQuery.isLoading}
            isError={catalogQuery.isError}
          />
        ))}
        <MediaRow
          title="Home Videos"
          titleTo="/library?type=Video"
          items={homeVideosQuery.data?.items}
          isLoading={homeVideosQuery.isLoading}
          isError={homeVideosQuery.isError}
        />
        <BecauseYouWatchedRow userId={userId} />
        {YOUTUBE_CHANNELS.map((channel) => (
          <HomeYouTubeChannelRow key={channel.id} channel={channel} />
        ))}
      </div>
    </div>
  )
}

/** Titles similar to whatever was watched last. Stays hidden until there is something to show. */
function BecauseYouWatchedRow({ userId }: { userId: string }) {
  const lastPlayedQuery = useQuery({
    queryKey: ['library', 'last-played', userId],
    queryFn: () => fetchLastPlayedItem(userId),
  })

  const lastPlayed = lastPlayedQuery.data
  // For an episode, recommend from the show it belongs to.
  const isEpisode = lastPlayed?.Type === BaseItemKind.Episode
  const sourceId = (isEpisode ? lastPlayed?.SeriesId : lastPlayed?.Id) ?? undefined
  const sourceName = (isEpisode ? lastPlayed?.SeriesName : lastPlayed?.Name) ?? undefined

  const similarQuery = useQuery({
    queryKey: ['library', 'similar', userId, sourceId],
    queryFn: () => fetchSimilarItems(userId, sourceId!),
    enabled: Boolean(sourceId),
  })

  if (!sourceId || !sourceName || !similarQuery.data?.length) return null

  return (
    <MediaRow
      title={`Because You Watched ${sourceName}`}
      shape="poster"
      items={similarQuery.data}
    />
  )
}

function HomeYouTubeChannelRow({ channel }: { channel: YouTubeChannel }) {
  const query = useQuery({
    queryKey: ['youtube', 'channel', channel.id],
    queryFn: ({ signal }) => fetchChannelVideos(channel, signal),
    staleTime: 1000 * 60 * 30,
  })

  return (
    <YouTubeRow
      title={channel.name}
      titleTo="/youtube"
      videos={query.data}
      isLoading={query.isLoading}
      isError={query.isError}
    />
  )
}
