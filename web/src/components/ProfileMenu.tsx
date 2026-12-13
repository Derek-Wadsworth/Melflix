import { useId } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { useDropdown } from '../hooks/useDropdown'
import { ChevronDownIcon } from './icons'

/** Avatar button with the signed-in user's name and sign-out. */
export function ProfileMenu() {
  const { session, logout } = useAuth()
  const panelId = useId()
  const { open, setOpen, rootRef, onBlur } = useDropdown()

  const name = session?.userName ?? 'Profile'
  const initial = name.slice(0, 1).toUpperCase()

  return (
    <div ref={rootRef} className="relative" onBlur={onBlur}>
      <button
        type="button"
        data-dropdown-trigger
        aria-label={`Profile menu for ${name}`}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        className="group flex h-9 items-center gap-1.5 rounded-sm text-white"
      >
        <span className="flex h-8 w-8 items-center justify-center rounded-sm bg-[var(--brand)] text-sm font-bold text-[var(--brand-ink)]">
          {initial}
        </span>
        <ChevronDownIcon
          className={`hidden text-base transition-transform duration-200 md:block ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open ? (
        <div
          id={panelId}
          tabIndex={-1}
          className="absolute right-0 top-[calc(100%+0.5rem)] z-50 w-56 overflow-hidden rounded-md border border-white/10 bg-[#1a1a1a] py-1 shadow-2xl shadow-black/60 outline-none"
        >
          <div className="border-b border-white/10 px-4 py-3">
            <p className="text-xs text-[var(--muted)]">Signed in as</p>
            <p className="truncate text-sm font-semibold text-white">{name}</p>
          </div>
          <Link
            to="/favorites"
            onClick={() => setOpen(false)}
            className="block px-4 py-2.5 text-sm text-[var(--text)] no-underline transition-colors hover:bg-white/10 focus-visible:bg-white/10 focus-visible:outline-offset-[-2px]"
          >
            My List
          </Link>
          <button
            type="button"
            onClick={() => {
              setOpen(false)
              void logout()
            }}
            className="block w-full px-4 py-2.5 text-left text-sm text-[var(--text)] transition-colors hover:bg-white/10 focus-visible:bg-white/10 focus-visible:outline-offset-[-2px]"
          >
            Sign out
          </button>
        </div>
      ) : null}
    </div>
  )
}
