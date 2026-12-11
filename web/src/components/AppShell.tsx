import { Link, NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'

const navClass = ({ isActive }: { isActive: boolean }) =>
  `text-sm no-underline transition ${
    isActive ? 'text-[var(--brand)]' : 'text-[var(--muted)] hover:text-[var(--text)]'
  }`

export function AppShell() {
  const { session, logout } = useAuth()

  return (
    <div className="min-h-svh bg-[var(--bg)] text-[var(--text)]">
      <header className="sticky top-0 z-20 flex items-center justify-between gap-4 border-b border-[var(--border)] bg-[color-mix(in_srgb,var(--bg)_88%,transparent)] px-6 py-4 backdrop-blur-md">
        <div className="flex items-center gap-6">
          <Link
            to="/"
            className="font-[family-name:var(--font-display)] text-2xl tracking-wide text-[var(--brand)] no-underline"
          >
            MelFlix
          </Link>
          <nav className="flex items-center gap-4">
            <NavLink to="/" end className={navClass}>
              Home
            </NavLink>
            <NavLink to="/library" className={navClass}>
              Library
            </NavLink>
          </nav>
        </div>
        <div className="flex items-center gap-4 text-sm">
          <span className="hidden text-[var(--muted)] sm:inline">{session?.userName}</span>
          <button
            type="button"
            onClick={() => void logout()}
            className="rounded-md border border-[var(--border)] bg-transparent px-3 py-1.5 text-[var(--text)] transition hover:border-[var(--brand)] hover:text-[var(--brand)]"
          >
            Log out
          </button>
        </div>
      </header>
      <main>
        <Outlet />
      </main>
    </div>
  )
}
