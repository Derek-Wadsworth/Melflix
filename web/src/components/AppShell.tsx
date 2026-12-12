import { Link, NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { SearchBar } from './SearchBar'

const navClass = ({ isActive }: { isActive: boolean }) =>
  `text-sm no-underline transition ${
    isActive ? 'text-[var(--brand)]' : 'text-[var(--muted)] hover:text-[var(--text)]'
  }`

export function AppShell() {
  const { session, logout } = useAuth()

  return (
    <div className="min-h-svh bg-[var(--bg)] text-[var(--text)]">
      <header className="sticky top-0 z-20 border-b border-[var(--border)] bg-[color-mix(in_srgb,var(--bg)_88%,transparent)] backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-3 px-6 py-3">
          <div className="flex min-w-0 flex-1 items-center gap-5 sm:gap-6">
            <Link
              to="/"
              className="shrink-0 font-[family-name:var(--font-display)] text-2xl tracking-wide text-[var(--brand)] no-underline"
            >
              MelFlix
            </Link>
            <nav className="flex items-center gap-3 sm:gap-4">
              <NavLink to="/" end className={navClass}>
                Home
              </NavLink>
              <NavLink to="/library" className={navClass}>
                Library
              </NavLink>
              <NavLink to="/favorites" className={navClass}>
                Favorites
              </NavLink>
            </nav>
          </div>

          <div className="order-last flex w-full items-center gap-3 sm:order-none sm:w-auto sm:flex-1 sm:justify-center">
            <SearchBar />
          </div>

          <div className="flex shrink-0 items-center gap-3 text-sm sm:gap-4">
            <span className="hidden text-[var(--muted)] md:inline">{session?.userName}</span>
            <button
              type="button"
              onClick={() => void logout()}
              className="rounded-md border border-[var(--border)] bg-transparent px-3 py-1.5 text-[var(--text)] transition hover:border-[var(--brand)] hover:text-[var(--brand)]"
            >
              Log out
            </button>
          </div>
        </div>
      </header>
      <main>
        <Outlet />
      </main>
    </div>
  )
}
