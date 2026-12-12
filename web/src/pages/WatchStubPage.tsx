import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { getPrimaryImageUrl } from '../lib/images'
import { canResume, fetchItem, getItemTitle, getProgressPercent } from '../lib/library'

export function WatchStubPage() {
  const { itemId = '' } = useParams()
  const { session } = useAuth()
  const userId = session!.userId

  const itemQuery = useQuery({
    queryKey: ['library', 'item', userId, itemId],
    queryFn: () => fetchItem(userId, itemId),
    enabled: Boolean(itemId),
  })

  if (itemQuery.isLoading) {
    return <div className="px-6 py-16 text-[var(--muted)]">Preparing playback…</div>
  }

  if (itemQuery.isError || !itemQuery.data) {
    return (
      <div className="px-6 py-16">
        <p className="text-[var(--danger)]">Couldn’t open that title for playback.</p>
        <Link to="/" className="mt-4 inline-block text-[var(--brand)]">
          Back home
        </Link>
      </div>
    )
  }

  const item = itemQuery.data
  const title = getItemTitle(item)
  const poster = getPrimaryImageUrl(item, 360)
  const progress = getProgressPercent(item)

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 px-6 py-16">
      <div className="flex gap-5">
        {poster ? (
          <img
            src={poster}
            alt=""
            className="h-40 w-28 rounded-md object-cover ring-1 ring-[var(--border)]"
          />
        ) : null}
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-[var(--brand)]">Playback</p>
          <h1 className="mt-2 font-[family-name:var(--font-display)] text-3xl text-[var(--text-strong)]">
            {title}
          </h1>
          <p className="mt-3 text-[var(--muted)]">
            The real video player (direct play, HLS, subtitles, and progress sync) lands in
            Milestone 4. Play and Resume are wired here so detail pages are ready.
          </p>
          {canResume(item) && progress != null ? (
            <p className="mt-2 text-sm text-[var(--muted)]">
              Saved progress: {Math.round(progress)}%
            </p>
          ) : null}
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <Link
          to={`/title/${item.Id}`}
          className="rounded-md border border-[var(--border)] px-4 py-2 text-sm text-[var(--text)] no-underline transition hover:border-[var(--brand)]"
        >
          ← Back to details
        </Link>
        <Link
          to="/"
          className="rounded-md bg-[var(--brand)] px-4 py-2 text-sm font-medium text-[var(--brand-ink)] no-underline"
        >
          Home
        </Link>
      </div>
    </div>
  )
}
