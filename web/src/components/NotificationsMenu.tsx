import { useId } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '../auth/AuthContext'
import { useDropdown } from '../hooks/useDropdown'
import { formatRelativeDate } from '../lib/format'
import { getWideImage } from '../lib/images'
import { fetchLatestItems, getItemTitle } from '../lib/library'
import { BellIcon } from './icons'
import { TitleLink } from './TitleLink'

const MAX_ITEMS = 6

/** Bell menu listing the most recently added titles in the library. */
export function NotificationsMenu() {
  const { session } = useAuth()
  const userId = session!.userId
  const panelId = useId()
  const { open, setOpen, rootRef, onBlur } = useDropdown()

  // Same query as the home "Recently Added" row, so this is usually cached.
  const latestQuery = useQuery({
    queryKey: ['library', 'latest', userId],
    queryFn: () => fetchLatestItems(userId),
  })
  const items = (latestQuery.data ?? []).slice(0, MAX_ITEMS)

  return (
    <div ref={rootRef} className="relative" onBlur={onBlur}>
      <button
        type="button"
        data-dropdown-trigger
        aria-label="New arrivals"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        className="flex h-9 w-9 items-center justify-center rounded-sm text-xl text-white transition-colors hover:text-[var(--muted)]"
      >
        <BellIcon />
      </button>

      {open ? (
        <div
          id={panelId}
          tabIndex={-1}
          className="absolute right-0 top-[calc(100%+0.5rem)] z-50 w-[min(24rem,calc(100vw-2rem))] overflow-hidden rounded-md border border-white/10 bg-[#1a1a1a] shadow-2xl shadow-black/60 outline-none"
        >
          <p className="border-b border-white/10 px-4 py-3 text-sm font-semibold text-white">
            New on MelFlix
          </p>

          {latestQuery.isLoading ? (
            <ul className="py-2" aria-busy="true" aria-label="Loading new arrivals">
              {[0, 1, 2].map((index) => (
                <li key={index} className="flex items-center gap-3 px-4 py-2">
                  <div className="skeleton aspect-video w-28 shrink-0 rounded-sm" />
                  <div className="flex-1 space-y-2">
                    <div className="skeleton h-3 w-3/4 rounded" />
                    <div className="skeleton h-2.5 w-1/3 rounded" />
                  </div>
                </li>
              ))}
            </ul>
          ) : latestQuery.isError ? (
            <p className="px-4 py-4 text-sm text-[var(--danger)]">
              Couldn’t load new arrivals.
            </p>
          ) : items.length === 0 ? (
            <p className="px-4 py-4 text-sm text-[var(--muted)]">
              Nothing new yet. Titles show up here as they’re added to Jellyfin.
            </p>
          ) : (
            <ul className="max-h-[min(26rem,65vh)] overflow-y-auto py-1">
              {items.map((item) => {
                const image = getWideImage(item, 240)
                const added = formatRelativeDate(item.DateCreated)
                return (
                  <li key={item.Id}>
                    <TitleLink
                      itemId={item.Id!}
                      onClick={() => setOpen(false)}
                      className="flex items-center gap-3 px-4 py-2 no-underline transition-colors hover:bg-white/10 focus-visible:bg-white/10 focus-visible:outline-offset-[-2px]"
                    >
                      <div className="aspect-video w-28 shrink-0 overflow-hidden rounded-sm bg-[var(--surface-2)]">
                        {image ? (
                          <img
                            src={image.url}
                            alt=""
                            loading="lazy"
                            className={`h-full w-full ${
                              image.kind === 'poster' ? 'object-contain' : 'object-cover'
                            }`}
                          />
                        ) : null}
                      </div>
                      <div className="min-w-0">
                        <p className="line-clamp-2 text-sm font-medium text-white">
                          {getItemTitle(item)}
                        </p>
                        {added ? (
                          <p className="mt-0.5 text-xs text-[var(--muted)]">Added {added}</p>
                        ) : null}
                      </div>
                    </TitleLink>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  )
}
