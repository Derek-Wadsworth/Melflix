import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { Breadcrumbs } from '../components/Breadcrumbs'
import { PosterCard } from '../components/PosterCard'
import { PosterSkeleton } from '../components/PosterSkeleton'
import {
  fetchGenres,
  fetchItemsByKind,
  type LibraryKind,
  type LibrarySort,
} from '../lib/library'

const KIND_OPTIONS: { value: LibraryKind; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'Movie', label: 'Movies' },
  { value: 'Series', label: 'Shows' },
  { value: 'Video', label: 'Home Videos' },
]

const SORT_OPTIONS: { value: LibrarySort; label: string }[] = [
  { value: 'DateCreated', label: 'Recently added' },
  { value: 'SortName', label: 'Title A–Z' },
  { value: 'PremiereDate', label: 'Release date' },
  { value: 'ProductionYear', label: 'Year' },
  { value: 'CommunityRating', label: 'Rating' },
]

function isLibraryKind(value: string | null): value is LibraryKind {
  return value === 'all' || value === 'Movie' || value === 'Series' || value === 'Video'
}

function isLibrarySort(value: string | null): value is LibrarySort {
  return (
    value === 'DateCreated' ||
    value === 'SortName' ||
    value === 'PremiereDate' ||
    value === 'ProductionYear' ||
    value === 'CommunityRating'
  )
}

export function LibraryPage() {
  const { session } = useAuth()
  const userId = session!.userId
  const [params, setParams] = useSearchParams()

  const typeParam = params.get('type')
  const sortParam = params.get('sort')
  const kind: LibraryKind = isLibraryKind(typeParam) ? typeParam : 'all'
  const sort: LibrarySort = isLibrarySort(sortParam) ? sortParam : 'DateCreated'
  const genre = params.get('genre') ?? ''

  const genresQuery = useQuery({
    queryKey: ['library', 'genres', userId],
    queryFn: () => fetchGenres(userId),
  })

  const itemsQuery = useQuery({
    queryKey: ['library', 'grid', userId, kind, sort, genre],
    queryFn: () =>
      fetchItemsByKind(userId, kind, {
        limit: 60,
        sort,
        genre: genre || undefined,
      }),
  })

  const subtitle = useMemo(() => {
    const parts = [
      KIND_OPTIONS.find((option) => option.value === kind)?.label ?? 'All',
      SORT_OPTIONS.find((option) => option.value === sort)?.label,
    ]
    if (genre) parts.push(genre)
    return parts.filter(Boolean).join(' · ')
  }, [kind, sort, genre])

  function updateParam(key: 'type' | 'sort' | 'genre', value: string) {
    const next = new URLSearchParams(params)
    const isDefault =
      (key === 'type' && value === 'all') ||
      (key === 'sort' && value === 'DateCreated') ||
      (key === 'genre' && value === '')

    if (isDefault) next.delete(key)
    else next.set(key, value)

    setParams(next, { replace: true })
  }

  return (
    <div className="mx-auto max-w-6xl px-6 py-8 pb-16">
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Library' }]} />

      <div className="mb-8 mt-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-[family-name:var(--font-display)] text-4xl text-[var(--text-strong)]">
            Library
          </h1>
          <p className="mt-1 text-sm text-[var(--muted)]">{subtitle}</p>
        </div>

        <div className="flex flex-wrap gap-3">
          <label className="flex flex-col gap-1 text-xs text-[var(--muted)]">
            Type
            <select
              value={kind}
              onChange={(event) => updateParam('type', event.target.value)}
              className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)]"
            >
              {KIND_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 text-xs text-[var(--muted)]">
            Sort
            <select
              value={sort}
              onChange={(event) => updateParam('sort', event.target.value)}
              className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)]"
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 text-xs text-[var(--muted)]">
            Genre
            <select
              value={genre}
              onChange={(event) => updateParam('genre', event.target.value)}
              className="min-w-40 rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)]"
            >
              <option value="">All genres</option>
              {(genresQuery.data ?? []).map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {itemsQuery.isError ? (
        <p className="text-[var(--danger)]">Couldn’t load the library. Is Jellyfin running?</p>
      ) : itemsQuery.isLoading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
          <PosterSkeleton count={12} size="grid" />
        </div>
      ) : itemsQuery.data && itemsQuery.data.items.length > 0 ? (
        <>
          <p className="mb-4 text-sm text-[var(--muted)]">
            {itemsQuery.data.total} title{itemsQuery.data.total === 1 ? '' : 's'}
          </p>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {itemsQuery.data.items.map((item) => (
              <PosterCard key={item.Id} item={item} size="grid" />
            ))}
          </div>
        </>
      ) : (
        <p className="text-[var(--muted)]">
          No titles match these filters. Add media under <code className="text-[var(--text)]">media/</code> and
          scan in Jellyfin.
        </p>
      )}
    </div>
  )
}
