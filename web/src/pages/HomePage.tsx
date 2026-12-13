import { useQuery } from '@tanstack/react-query'
import { useAuth } from '../auth/AuthContext'
import { HeroBanner } from '../components/HeroBanner'
import { MediaRow } from '../components/MediaRow'
import { YouTubeRow } from '../components/YouTubeRow'
import {
  fetchItemsByKind,
  fetchLatestItems,
  fetchResumeItems,
} from '../lib/library'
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

  const featured =
    latestQuery.data?.[0] ??
    moviesQuery.data?.items[0] ??
    homeVideosQuery.data?.items[0] ??
    showsQuery.data?.items[0]

  const heroLoading =
    latestQuery.isLoading &&
    moviesQuery.isLoading &&
    homeVideosQuery.isLoading &&
    showsQuery.isLoading

  const heroError =
    latestQuery.isError &&
    moviesQuery.isError &&
    homeVideosQuery.isError &&
    showsQuery.isError

  return (
    <div className="pb-16">
      <HeroBanner item={featured} isLoading={heroLoading} isError={heroError} />

      <div className="mt-8 flex flex-col gap-10">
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
        <MediaRow
          title="Movies"
          items={moviesQuery.data?.items}
          isLoading={moviesQuery.isLoading}
          isError={moviesQuery.isError}
        />
        {YOUTUBE_CHANNELS.map((channel) => (
          <HomeYouTubeChannelRow key={channel.id} channel={channel} />
        ))}
        <MediaRow
          title="Shows"
          items={showsQuery.data?.items}
          isLoading={showsQuery.isLoading}
          isError={showsQuery.isError}
        />
        <MediaRow
          title="Home Videos"
          items={homeVideosQuery.data?.items}
          isLoading={homeVideosQuery.isLoading}
          isError={homeVideosQuery.isError}
        />
      </div>
    </div>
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
      videos={query.data}
      isLoading={query.isLoading}
      isError={query.isError}
    />
  )
}
