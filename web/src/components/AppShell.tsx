import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { SearchBar } from './SearchBar'

const navClass = ({ isActive }: { isActive: boolean }) =>
  `block rounded-md px-3 py-2.5 text-sm no-underline transition sm:px-0 sm:py-0 ${
    isActive
      ? 'bg-[color-mix(in_srgb,var(--brand)_16%,transparent)] text-[var(--brand)] sm:bg-transparent'
      : 'text-[var(--muted)] hover:text-[var(--text)]'
  }`

export function AppShell() {
  const { session, logout } = useAuth()
  const location = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    setMenuOpen(false)
  }, [location.pathname])

  return (
    <div className="min-h-svh bg-[var(--bg)] text-[var(--text)]">
      <header className="sticky top-0 z-20 border-b border-[var(--border)] bg-[color-mix(in_srgb,var(--bg)_88%,transparent)] pt-[env(safe-area-inset-top)] backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              to="/"
              className="shrink-0 font-[family-name:var(--font-display)] text-2xl tracking-wide text-[var(--brand)] no-underline"
            >
              MelFlix
            </Link>
            <nav className="hidden items-center gap-4 sm:flex">
              <NavLink to="/" end className={navClass}>
                Home
              </NavLink>
              <NavLink to="/library" className={navClass}>
                Library
              </NavLink>
              <NavLink to="/youtube" className={navClass}>
                YouTube
              </NavLink>
              <NavLink to="/favorites" className={navClass}>
                Favorites
              </NavLink>
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-4">
            <span className="hidden text-sm text-[var(--muted)] md:inline">
              {session?.userName}
            </span>
            <button
              type="button"
              onClick={() => void logout()}
              className="hidden min-h-10 rounded-md border border-[var(--border)] bg-transparent px-3 py-1.5 text-sm text-[var(--text)] transition hover:border-[var(--brand)] hover:text-[var(--brand)] sm:inline-flex sm:items-center"
            >
              Log out
            </button>
            <button
              type="button"
              className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-md border border-[var(--border)] text-sm text-[var(--text)] sm:hidden"
              aria-expanded={menuOpen}
              aria-controls="mobile-nav"
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? 'Close' : 'Menu'}
            </button>
          </div>

          <div className="order-last w-full sm:order-none sm:max-w-sm sm:flex-1">
            <SearchBar />
          </div>
        </div>

        {menuOpen ? (
          <div
            id="mobile-nav"
            className="border-t border-[var(--border)] px-4 py-3 sm:hidden"
          >
            <nav className="flex flex-col gap-1">
              <NavLink to="/" end className={navClass}>
                Home
              </NavLink>
              <NavLink to="/library" className={navClass}>
                Library
              </NavLink>
              <NavLink to="/youtube" className={navClass}>
                YouTube
              </NavLink>
              <NavLink to="/favorites" className={navClass}>
                Favorites
              </NavLink>
              <button
                type="button"
                onClick={() => void logout()}
                className="mt-2 min-h-11 rounded-md border border-[var(--border)] px-3 py-2 text-left text-sm text-[var(--text)]"
              >
                Log out{session?.userName ? ` (${session.userName})` : ''}
              </button>
            </nav>
          </div>
        ) : null}
      </header>
      <main className="pb-[env(safe-area-inset-bottom)]">
        <Outlet />
      </main>
    </div>
  )
}
