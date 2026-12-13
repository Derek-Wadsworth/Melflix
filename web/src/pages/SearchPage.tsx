import { useQuery } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { MediaGrid } from '../components/MediaGrid'
import { searchItems } from '../lib/library'
import { pageTitle, textLink } from '../lib/styles'

export function SearchPage() {
  const { session } = useAuth()
  const userId = session!.userId
  const [params] = useSearchParams()
  const query = (params.get('q') ?? '').trim()
  const searchable = query.length >= 2

  const resultsQuery = useQuery({
    queryKey: ['library', 'search-page', userId, query],
    queryFn: () => searchItems(userId, query, 48),
    enabled: searchable,
  })

  const count = resultsQuery.data?.length ?? 0

  return (
    <div className="page page-x">
      <h1 className={`${pageTitle} mb-8`}>
        {searchable ? (
          <>
            <span className="font-normal text-[var(--muted)]">Results for </span>
            {query}
          </>
        ) : (
          'Search'
        )}
      </h1>

      {!searchable ? (
        <p className="m-0 text-[var(--muted)]">
          Type at least 2 characters in the search box at the top of the page.
        </p>
      ) : resultsQuery.isError ? (
        <p className="m-0 text-[var(--danger)]">Search failed. Try again in a moment.</p>
      ) : resultsQuery.isLoading || count > 0 ? (
        <MediaGrid items={resultsQuery.data} isLoading={resultsQuery.isLoading} />
      ) : (
        <div>
          <p className="m-0 text-[var(--muted)]">No titles matched “{query}”.</p>
          <Link to="/library" className={`${textLink} mt-4 inline-block`}>
            Browse everything
          </Link>
        </div>
      )}
    </div>
  )
}
