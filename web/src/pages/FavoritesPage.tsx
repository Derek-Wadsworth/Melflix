import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { MediaGrid } from '../components/MediaGrid'
import { fetchFavoriteItems } from '../lib/library'
import { pageTitle, textLink } from '../lib/styles'

/** "My List": titles saved with the + button (Jellyfin favorites). */
export function FavoritesPage() {
  const { session } = useAuth()
  const userId = session!.userId

  const favoritesQuery = useQuery({
    queryKey: ['library', 'favorites', userId],
    queryFn: () => fetchFavoriteItems(userId),
  })

  const count = favoritesQuery.data?.length ?? 0

  return (
    <div className="page page-x">
      <h1 className={`${pageTitle} mb-8`}>My List</h1>

      {favoritesQuery.isError ? (
        <p className="text-[var(--danger)]">Couldn’t load your list.</p>
      ) : favoritesQuery.isLoading || count > 0 ? (
        <MediaGrid items={favoritesQuery.data} isLoading={favoritesQuery.isLoading} />
      ) : (
        <div>
          <p className="m-0 text-[var(--muted)]">
            Nothing saved yet. Use the + button on any title to add it here.
          </p>
          <Link to="/" className={`${textLink} mt-4 inline-block`}>
            Find something to watch
          </Link>
        </div>
      )}
    </div>
  )
}
