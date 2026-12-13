import { useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { MediaGrid } from '../components/MediaGrid'
import {
  fetchGenres,
  fetchItemsByKind,
  type LibraryKind,
  type LibrarySort,
} from '../lib/library'
import { pageTitle, selectField } from '../lib/styles'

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

  const heading =
    kind === 'all'
      ? 'Browse'
      : (KIND_OPTIONS.find((option) => option.value === kind)?.label ?? 'Browse')

  const total = itemsQuery.data?.total
  const shown = itemsQuery.data?.items.length ?? 0
  const summary =
    total == null
      ? ''
      : `${shown < total ? `First ${shown} of ${total} titles` : `${total} title${total === 1 ? '' : 's'}`}${
          genre ? ` in ${genre}` : ''
        }`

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
    <div className="page page-x">
      <div className="mb-8 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className={pageTitle}>{heading}</h1>
          <p className="m-0 mt-1.5 min-h-5 text-sm text-[var(--muted)]" aria-live="polite">
            {summary}
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <FilterSelect
            label="Type"
            value={kind}
            options={KIND_OPTIONS}
            onChange={(value) => updateParam('type', value)}
          />
          <FilterSelect
            label="Sort by"
            value={sort}
            options={SORT_OPTIONS}
            onChange={(value) => updateParam('sort', value)}
          />
          <FilterSelect
            label="Genre"
            value={genre}
            options={[
              { value: '', label: 'All genres' },
              ...(genresQuery.data ?? []).map((name) => ({ value: name, label: name })),
            ]}
            onChange={(value) => updateParam('genre', value)}
          />
        </div>
      </div>

      {itemsQuery.isError ? (
        <p className="text-[var(--danger)]">Couldn’t load the library. Is Jellyfin running?</p>
      ) : itemsQuery.isLoading || shown > 0 ? (
        <MediaGrid
          items={itemsQuery.data?.items}
          isLoading={itemsQuery.isLoading}
          variant={kind === 'Video' ? 'thumb' : 'poster'}
        />
      ) : (
        <p className="text-[var(--muted)]">
          No titles match these filters. Add media under{' '}
          <code className="text-[var(--text)]">media/</code> and scan in Jellyfin.
        </p>
      )}
    </div>
  )
}

function FilterSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: string
  options: { value: string; label: string }[]
  onChange: (value: string) => void
}) {
  return (
    <label className="flex flex-col gap-1 text-xs font-medium text-[var(--muted)]">
      {label}
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={selectField}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  )
}
