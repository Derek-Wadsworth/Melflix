import { useQuery } from '@tanstack/react-query'
import { YouTubeRow } from '../components/YouTubeRow'
import { YOUTUBE_CHANNELS, fetchChannelVideos, type YouTubeChannel } from '../lib/youtube'
import { pageTitle } from '../lib/styles'

export function YouTubePage() {
  return (
    <div className="page">
      <div className="page-x">
        <h1 className={pageTitle}>YouTube</h1>
        <p className="m-0 mt-2 max-w-xl text-sm text-[var(--muted)]">
          The latest uploads from Melissa’s favorite creators, played with YouTube’s own
          player.
        </p>
      </div>

      <div className="mt-8 flex flex-col gap-[clamp(1.75rem,3vw,3rem)]">
        {YOUTUBE_CHANNELS.map((channel) => (
          <ChannelRow key={channel.id} channel={channel} />
        ))}
      </div>
    </div>
  )
}

function ChannelRow({ channel }: { channel: YouTubeChannel }) {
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
      hideWhenEmpty={false}
    />
  )
}
