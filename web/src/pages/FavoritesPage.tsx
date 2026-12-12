import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { Breadcrumbs } from '../components/Breadcrumbs'
import { PosterCard } from '../components/PosterCard'
import { PosterSkeleton } from '../components/PosterSkeleton'
import { fetchFavoriteItems } from '../lib/library'

export function FavoritesPage() {
  const { session } = useAuth()
  const userId = session!.userId

  const favoritesQuery = useQuery({
    queryKey: ['library', 'favorites', userId],
    queryFn: () => fetchFavoriteItems(userId),
  })

  return (
    <div className="mx-auto max-w-6xl px-6 py-8 pb-16">
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Favorites' }]} />

      <header className="mt-6">
        <h1 className="font-[family-name:var(--font-display)] text-3xl text-[var(--text-strong)]">
          Favorites
        </h1>
        <p className="mt-2 text-sm text-[var(--muted)]">
          Titles you’ve marked as favorites in MelFlix / Jellyfin.
        </p>
      </header>

      {favoritesQuery.isLoading ? (
        <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          <PosterSkeleton count={10} size="grid" />
        </div>
      ) : favoritesQuery.isError ? (
        <p className="mt-10 text-[var(--danger)]">Couldn’t load favorites.</p>
      ) : (favoritesQuery.data?.length ?? 0) === 0 ? (
        <div className="mt-10">
          <p className="text-[var(--muted)]">No favorites yet. Open a title and tap Favorite.</p>
          <Link to="/library" className="mt-4 inline-block text-[var(--brand)]">
            Browse the library
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {favoritesQuery.data!.map((item) => (
            <PosterCard key={item.Id} item={item} size="grid" />
          ))}
        </div>
      )}
    </div>
  )
}
