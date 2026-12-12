import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { Breadcrumbs } from '../components/Breadcrumbs'
import { PosterCard } from '../components/PosterCard'
import { PosterSkeleton } from '../components/PosterSkeleton'
import { searchItems } from '../lib/library'

export function SearchPage() {
  const { session } = useAuth()
  const userId = session!.userId
  const [params] = useSearchParams()
  const query = (params.get('q') ?? '').trim()

  const resultsQuery = useQuery({
    queryKey: ['library', 'search-page', userId, query],
    queryFn: () => searchItems(userId, query, 48),
    enabled: query.length >= 2,
  })

  const crumbs = useMemo(
    () => [
      { label: 'Home', to: '/' },
      { label: 'Search', to: '/search' },
      ...(query ? [{ label: query }] : []),
    ],
    [query],
  )

  return (
    <div className="mx-auto max-w-6xl px-6 py-8 pb-16">
      <Breadcrumbs items={crumbs} />

      <header className="mt-6">
        <h1 className="font-[family-name:var(--font-display)] text-3xl text-[var(--text-strong)]">
          Search
        </h1>
        <p className="mt-2 text-sm text-[var(--muted)]">
          {query
            ? `Results for “${query}”`
            : 'Type a title in the header search, or open a result from the dropdown.'}
        </p>
      </header>

      {!query || query.length < 2 ? (
        <p className="mt-10 text-[var(--muted)]">
          Enter at least 2 characters in the search box above.
        </p>
      ) : resultsQuery.isLoading ? (
        <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          <PosterSkeleton count={10} size="grid" />
        </div>
      ) : resultsQuery.isError ? (
        <p className="mt-10 text-[var(--danger)]">Search failed. Try again in a moment.</p>
      ) : (resultsQuery.data?.length ?? 0) === 0 ? (
        <div className="mt-10">
          <p className="text-[var(--muted)]">No titles matched “{query}”.</p>
          <Link to="/library" className="mt-4 inline-block text-[var(--brand)]">
            Browse the library
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {resultsQuery.data!.map((item) => (
            <PosterCard key={item.Id} item={item} size="grid" />
          ))}
        </div>
      )}
    </div>
  )
}
