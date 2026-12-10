import { Link, Outlet } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'

export function AppShell() {
  const { session, logout } = useAuth()

  return (
    <div className="min-h-svh bg-[var(--bg)] text-[var(--text)]">
      <header className="flex items-center justify-between gap-4 border-b border-[var(--border)] px-6 py-4">
        <Link
          to="/"
          className="font-[family-name:var(--font-display)] text-2xl tracking-wide text-[var(--brand)] no-underline"
        >
          MelFlix
        </Link>
        <div className="flex items-center gap-4 text-sm">
          <span className="text-[var(--muted)]">{session?.userName}</span>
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
