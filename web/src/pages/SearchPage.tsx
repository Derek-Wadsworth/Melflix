import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { MediaGrid } from '../components/MediaGrid'
import { YouTubeCard } from '../components/YouTubeCard'
import { searchItems } from '../lib/library'
import { sectionTitle, pageTitle, textLink } from '../lib/styles'
import {
  fetchChannelCatalog,
  fetchMusicCatalog,
  fetchYoutubeCatalog,
  parseSearchScope,
  searchYoutubeVideos,
  type SearchMediaScope,
} from '../lib/youtube'

function catalogQueryKey(scope: SearchMediaScope) {
  if (scope === 'youtube') return ['youtube', 'catalog', 'channels'] as const
  if (scope === 'music') return ['youtube', 'catalog', 'music'] as const
  return ['youtube', 'catalog'] as const
}

function fetchCatalogForScope(scope: SearchMediaScope, signal?: AbortSignal) {
  if (scope === 'youtube') return fetchChannelCatalog(signal)
  if (scope === 'music') return fetchMusicCatalog(signal)
  return fetchYoutubeCatalog(signal)
}

export function SearchPage() {
  const { session } = useAuth()
  const userId = session!.userId
  const [params] = useSearchParams()
  const query = (params.get('q') ?? '').trim()
  const scope = parseSearchScope(params.get('scope'))
  const scopedToSection = scope !== 'all'
  const searchable = query.length >= 2

  const libraryQuery = useQuery({
    queryKey: ['library', 'search-page', userId, query],
    queryFn: () => searchItems(userId, query, 48),
    enabled: searchable && !scopedToSection,
  })

  const videoCatalogQuery = useQuery({
    queryKey: catalogQueryKey(scope),
    queryFn: ({ signal }) => fetchCatalogForScope(scope, signal),
    staleTime: 1000 * 60 * 30,
    enabled: searchable,
  })

  const videoResults = useMemo(
    () => searchYoutubeVideos(videoCatalogQuery.data ?? [], query, 48),
    [videoCatalogQuery.data, query],
  )

  const libraryCount = scopedToSection ? 0 : (libraryQuery.data?.length ?? 0)
  const videoCount = videoResults.length
  const loading =
    (!scopedToSection && libraryQuery.isLoading) ||
    (videoCatalogQuery.isLoading && videoCount === 0)
  const hasAny = libraryCount > 0 || videoCount > 0
  const failed =
    scopedToSection
      ? videoCatalogQuery.isError
      : libraryQuery.isError && videoCatalogQuery.isError

  const videoSectionTitle =
    scope === 'youtube' ? 'YouTube' : scope === 'music' ? 'Music' : 'YouTube & Music'
  const emptyHint =
    scope === 'youtube'
      ? 'Search creators from the YouTube section.'
      : scope === 'music'
        ? 'Search music by artist, title, or tags.'
        : 'Type at least 2 characters in the search box at the top of the page. On Music, tags match even when they are not in the title.'

  return (
    <div className="page page-x">
      <h1 className={`${pageTitle} mb-8`}>
        {searchable ? (
          <>
            <span className="font-normal text-[var(--muted)]">Results for </span>
            {query}
            {scopedToSection ? (
              <span className="font-normal text-[var(--muted)]"> in {videoSectionTitle}</span>
            ) : null}
          </>
        ) : (
          'Search'
        )}
      </h1>

      {!searchable ? (
        <p className="m-0 text-[var(--muted)]">{emptyHint}</p>
      ) : failed ? (
        <p className="m-0 text-[var(--danger)]">Search failed. Try again in a moment.</p>
      ) : loading || hasAny ? (
        <div className="flex flex-col gap-12">
          {loading && !hasAny ? (
            scopedToSection ? (
              <ul
                className="m-0 grid list-none grid-cols-2 gap-x-2 gap-y-7 p-0 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6"
                aria-busy="true"
                aria-label="Loading results"
              >
                {Array.from({ length: 8 }, (_, index) => (
                  <li key={index} aria-hidden>
                    <div className="skeleton aspect-video rounded-[4px]" />
                    <div className="skeleton mt-2 h-3 w-4/5 rounded-sm" />
                  </li>
                ))}
              </ul>
            ) : (
              <MediaGrid isLoading skeletonCount={14} />
            )
          ) : (
            <>
              {!scopedToSection && (libraryCount > 0 || libraryQuery.isLoading) ? (
                <section>
                  <h2 className={`${sectionTitle} mb-5`}>Library</h2>
                  <MediaGrid items={libraryQuery.data} isLoading={libraryQuery.isLoading} />
                </section>
              ) : null}
              {videoCount > 0 || videoCatalogQuery.isLoading ? (
                <section>
                  {!scopedToSection ? (
                    <h2 className={`${sectionTitle} mb-5`}>{videoSectionTitle}</h2>
                  ) : null}
                  {videoCatalogQuery.isLoading && videoCount === 0 ? (
                    <ul
                      className="m-0 grid list-none grid-cols-2 gap-x-2 gap-y-7 p-0 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6"
                      aria-busy="true"
                      aria-label={`Loading ${videoSectionTitle} results`}
                    >
                      {Array.from({ length: 8 }, (_, index) => (
                        <li key={index} aria-hidden>
                          <div className="skeleton aspect-video rounded-[4px]" />
                          <div className="skeleton mt-2 h-3 w-4/5 rounded-sm" />
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <ul className="m-0 grid list-none grid-cols-2 gap-x-2 gap-y-7 p-0 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
                      {videoResults.map((video) => (
                        <li key={video.id} className="min-w-0">
                          <YouTubeCard
                            video={video}
                            showChannel
                            showTags={scope !== 'youtube'}
                            backTo={
                              scope === 'music'
                                ? '/music'
                                : scope === 'youtube'
                                  ? '/youtube'
                                  : undefined
                            }
                          />
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              ) : null}
            </>
          )}
        </div>
      ) : (
        <div>
          <p className="m-0 text-[var(--muted)]">No titles matched “{query}”.</p>
          <Link
            to={scope === 'music' ? '/music' : scope === 'youtube' ? '/youtube' : '/library'}
            className={`${textLink} mt-4 inline-block`}
          >
            {scope === 'music'
              ? 'Back to Music'
              : scope === 'youtube'
                ? 'Back to YouTube'
                : 'Browse everything'}
          </Link>
        </div>
      )}
    </div>
  )
}
