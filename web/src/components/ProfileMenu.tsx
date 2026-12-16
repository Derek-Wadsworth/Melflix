import { useId } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { useAvatar } from '../auth/AvatarContext'
import { useDropdown } from '../hooks/useDropdown'
import { UserAvatar } from './UserAvatar'
import { ChevronDownIcon } from './icons'

/** Avatar opens My Profile; chevron opens the account menu. */
export function ProfileMenu() {
  const { session, logout } = useAuth()
  const { avatarId } = useAvatar()
  const navigate = useNavigate()
  const panelId = useId()
  const { open, setOpen, rootRef, onBlur } = useDropdown()

  const name = session?.userName ?? 'Profile'

  return (
    <div ref={rootRef} className="relative" onBlur={onBlur}>
      <div className="flex items-center gap-0.5">
        <button
          type="button"
          aria-label={`My Profile for ${name}`}
          onClick={() => navigate('/profile')}
          className="rounded-full text-white transition-transform duration-200 hover:scale-105"
        >
          <UserAvatar avatarId={avatarId} size="sm" alt={`${name} avatar`} />
        </button>
        <button
          type="button"
          data-dropdown-trigger
          aria-label={`Profile menu for ${name}`}
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((value) => !value)}
          className="flex h-9 w-7 items-center justify-center rounded-sm text-white"
        >
          <ChevronDownIcon
            className={`text-base transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
          />
        </button>
      </div>

      {open ? (
        <div
          id={panelId}
          tabIndex={-1}
          className="absolute right-0 top-[calc(100%+0.5rem)] z-50 w-56 overflow-hidden rounded-md border border-white/10 bg-[#1a1a1a] py-1 shadow-2xl shadow-black/60 outline-none"
        >
          <div className="flex items-center gap-3 border-b border-white/10 px-4 py-3">
            <UserAvatar avatarId={avatarId} size="sm" alt="" />
            <div className="min-w-0">
              <p className="text-xs text-[var(--muted)]">Signed in as</p>
              <p className="truncate text-sm font-semibold text-white">{name}</p>
            </div>
          </div>
          <Link
            to="/profile"
            onClick={() => setOpen(false)}
            className="block px-4 py-2.5 text-sm text-[var(--text)] no-underline transition-colors hover:bg-white/10 focus-visible:bg-white/10 focus-visible:outline-offset-[-2px]"
          >
            My Profile
          </Link>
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
