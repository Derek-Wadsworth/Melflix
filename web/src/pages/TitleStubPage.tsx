import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { getBackdropImageUrl, getPrimaryImageUrl } from '../lib/images'
import { fetchItem, getItemTitle } from '../lib/library'

export function TitleStubPage() {
  const { itemId = '' } = useParams()
  const { session } = useAuth()
  const userId = session!.userId

  const itemQuery = useQuery({
    queryKey: ['library', 'item', userId, itemId],
    queryFn: () => fetchItem(userId, itemId),
    enabled: Boolean(itemId),
  })

  if (itemQuery.isLoading) {
    return (
      <div className="px-6 py-16 text-[var(--muted)]">Loading title…</div>
    )
  }

  if (itemQuery.isError || !itemQuery.data) {
    return (
      <div className="px-6 py-16">
        <p className="text-[var(--danger)]">Couldn’t find that title.</p>
        <Link to="/library" className="mt-4 inline-block text-[var(--brand)]">
          Back to library
        </Link>
      </div>
    )
  }

  const item = itemQuery.data
  const title = getItemTitle(item)
  const poster = getPrimaryImageUrl(item, 480)
  const backdrop = getBackdropImageUrl(item)

  return (
    <div className="relative pb-16">
      <div className="relative h-56 overflow-hidden sm:h-72">
        {backdrop ? (
          <img src={backdrop} alt="" className="h-full w-full object-cover" />
        ) : (
          <div className="h-full w-full bg-[var(--surface)]" />
        )}
        <div className="absolute inset-0 bg-[linear-gradient(0deg,var(--bg),transparent_70%)]" />
      </div>

      <div className="relative z-10 mx-auto flex max-w-5xl flex-col gap-6 px-6 sm:-mt-28 sm:flex-row">
        <div className="w-40 shrink-0 overflow-hidden rounded-md ring-1 ring-[var(--border)] sm:w-48">
          {poster ? (
            <img src={poster} alt="" className="aspect-[2/3] w-full object-cover" />
          ) : (
            <div className="aspect-[2/3] bg-[var(--surface)]" />
          )}
        </div>

        <div className="flex-1 pt-2">
          <p className="text-xs uppercase tracking-[0.18em] text-[var(--muted)]">
            {item.Type}
            {item.ProductionYear ? ` · ${item.ProductionYear}` : ''}
          </p>
          <h1 className="mt-1 font-[family-name:var(--font-display)] text-4xl text-[var(--text-strong)]">
            {title}
          </h1>
          {item.Overview ? (
            <p className="mt-4 max-w-2xl text-[var(--muted)]">{item.Overview}</p>
          ) : null}
          <p className="mt-6 text-sm text-[var(--muted)]">
            Full detail pages (cast, seasons, play) arrive in Milestone 3.
          </p>
          <Link
            to="/library"
            className="mt-4 inline-block text-sm text-[var(--brand)] no-underline hover:underline"
          >
            ← Back to library
          </Link>
        </div>
      </div>
    </div>
  )
}
