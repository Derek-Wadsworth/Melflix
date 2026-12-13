import { useQuery } from '@tanstack/react-query'
import { YouTubeRow } from '../components/YouTubeRow'
import { Breadcrumbs } from '../components/Breadcrumbs'
import { YOUTUBE_CHANNELS, fetchChannelVideos } from '../lib/youtube'

export function YouTubePage() {
  return (
    <div className="mx-auto max-w-6xl px-4 pb-16 pt-6 sm:px-6">
      <Breadcrumbs
        items={[
          { label: 'Home', to: '/' },
          { label: 'YouTube' },
        ]}
      />
      <h1 className="mt-4 font-[family-name:var(--font-display)] text-3xl text-[var(--text-strong)] sm:text-4xl">
        YouTube
      </h1>
      <p className="mt-2 max-w-xl text-sm text-[var(--muted)]">
        Latest uploads from Melissa's curated creators. Playback uses YouTube's
        official player — nothing is downloaded to MelFlix.
      </p>

      <div className="mt-10 flex flex-col gap-10">
        {YOUTUBE_CHANNELS.map((channel) => (
          <ChannelSection key={channel.id} channelId={channel.id} name={channel.name} />
        ))}
      </div>
    </div>
  )
}

function ChannelSection({ channelId, name }: { channelId: string; name: string }) {
  const channel = YOUTUBE_CHANNELS.find((c) => c.id === channelId)!
  const query = useQuery({
    queryKey: ['youtube', 'channel', channelId],
    queryFn: ({ signal }) => fetchChannelVideos(channel, signal),
    staleTime: 1000 * 60 * 30,
  })

  return (
    <YouTubeRow
      title={name}
      videos={query.data}
      isLoading={query.isLoading}
      isError={query.isError}
      emptyLabel={`No recent videos from ${name}.`}
      hideWhenEmpty={false}
      seeAllTo={undefined}
    />
  )
}
