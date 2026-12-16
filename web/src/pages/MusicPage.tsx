import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { MusicHero } from '../components/MusicHero'
import { YouTubeRow } from '../components/YouTubeRow'
import {
  MUSIC_PLAYLISTS,
  fetchMusicCatalog,
  fetchPlaylistVideos,
  isPlaylistConfigured,
  pickRandomMusicHero,
  type YouTubePlaylist,
  type YouTubeVideo,
} from '../lib/youtube'
import { textLink } from '../lib/styles'

export function MusicPage() {
  const configured = MUSIC_PLAYLISTS.filter(isPlaylistConfigured)
  const pending = MUSIC_PLAYLISTS.filter((p) => !isPlaylistConfigured(p))

  const catalogQuery = useQuery({
    queryKey: ['youtube', 'catalog', 'music'],
    queryFn: ({ signal }) => fetchMusicCatalog(signal),
    // Local catalog is static between syncs; Atom fallback can lag YouTube UI.
    staleTime: 1000 * 60 * 5,
    enabled: configured.length > 0,
  })

  const [featured, setFeatured] = useState<YouTubeVideo | undefined>()

  useEffect(() => {
    const videos = catalogQuery.data
    if (!videos?.length) {
      setFeatured(undefined)
      return
    }
    setFeatured(pickRandomMusicHero(videos))
  }, [catalogQuery.data])

  const heroLoading = configured.length > 0 && catalogQuery.isLoading
  const heroError = configured.length > 0 && catalogQuery.isError

  return (
    <div className="pb-16">
      <MusicHero video={featured} isLoading={heroLoading} isError={heroError} />

      <div
        id="music-genres"
        className="relative z-10 mt-6 flex scroll-mt-24 flex-col gap-[clamp(1.75rem,3vw,3rem)] sm:-mt-[clamp(2rem,7vw,7rem)]"
      >
        {configured.length === 0 ? (
          <div className="page-x max-w-xl text-sm text-[var(--muted)]">
            <p className="m-0">
              Add a YouTube playlist id for each genre in{' '}
              <code className="text-[var(--text)]">web/src/lib/musicPlaylists.ts</code> (the{' '}
              <code className="text-[var(--text)]">list=</code> value from the playlist URL), then
              sync with{' '}
              <code className="text-[var(--text)]">node scripts/sync-music-catalog.mjs</code>.
            </p>
            <ul className="mt-4 list-disc space-y-1 pl-5">
              {MUSIC_PLAYLISTS.map((playlist) => (
                <li key={playlist.name}>{playlist.name}</li>
              ))}
            </ul>
            <p className="m-0 mt-4">
              Example:{' '}
              <a
                href="https://www.youtube.com/playlist?list=PLxxxx"
                className={textLink}
                target="_blank"
                rel="noreferrer"
              >
                youtube.com/playlist?list=PLxxxx
              </a>
            </p>
          </div>
        ) : (
          <>
            {configured.map((playlist) => (
              <PlaylistRow key={playlist.id} playlist={playlist} />
            ))}
            {pending.length > 0 ? (
              <div className="page-x text-sm text-[var(--muted)]">
                <p className="m-0 font-medium text-[var(--text)]">Still needs a playlist id</p>
                <ul className="mt-2 list-disc space-y-1 pl-5">
                  {pending.map((playlist) => (
                    <li key={playlist.name}>{playlist.name}</li>
                  ))}
                </ul>
              </div>
            ) : null}
          </>
        )}
      </div>
    </div>
  )
}

function PlaylistRow({ playlist }: { playlist: YouTubePlaylist }) {
  const query = useQuery({
    queryKey: ['youtube', 'playlist', playlist.id],
    queryFn: ({ signal }) => fetchPlaylistVideos(playlist, signal),
    staleTime: 1000 * 60 * 5,
  })

  return (
    <YouTubeRow
      title={playlist.name}
      videos={query.data}
      isLoading={query.isLoading}
      isError={query.isError}
      hideWhenEmpty={false}
      showChannel
      watchFrom="/music"
    />
  )
}
