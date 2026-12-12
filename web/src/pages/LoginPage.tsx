import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'

export function LoginPage() {
  const { status, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from =
    (location.state as { from?: string } | null)?.from &&
    (location.state as { from?: string }).from !== '/login'
      ? (location.state as { from: string }).from
      : '/'

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  if (status === 'loading') {
    return (
      <div className="flex min-h-svh items-center justify-center bg-[var(--bg)] text-[var(--muted)]">
        Restoring session…
      </div>
    )
  }

  if (status === 'authenticated') {
    return <Navigate to={from} replace />
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      await login(username.trim(), password)
      navigate(from, { replace: true })
    } catch {
      setError('Could not sign in. Check your Jellyfin username and password.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="relative flex min-h-svh items-center justify-center overflow-hidden px-4">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(196,92,62,0.22),_transparent_55%),linear-gradient(160deg,#14110f_0%,#1c1714_45%,#0e0c0b_100%)]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.07] [background-image:url('data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%224%22 height=%224%22%3E%3Crect width=%224%22 height=%224%22 fill=%22%23fff%22 fill-opacity=%220.5%22/%3E%3C/svg%3E')]"
      />

      <div className="relative w-full max-w-md">
        <p className="mb-2 font-[family-name:var(--font-display)] text-5xl tracking-wide text-[var(--brand)]">
          MelFlix
        </p>
        <p className="mb-8 text-[var(--muted)]">Sign in with your Jellyfin account.</p>

        <form
          onSubmit={(event) => void onSubmit(event)}
          className="flex flex-col gap-4 border border-[var(--border)] bg-[color-mix(in_srgb,var(--surface)_88%,transparent)] p-6 backdrop-blur-sm"
        >
          <label className="flex flex-col gap-1.5 text-left text-sm">
            <span className="text-[var(--muted)]">Username</span>
            <input
              name="username"
              autoComplete="username"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              required
              className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-[var(--text)] outline-none focus:border-[var(--brand)]"
            />
          </label>

          <label className="flex flex-col gap-1.5 text-left text-sm">
            <span className="text-[var(--muted)]">Password</span>
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-[var(--text)] outline-none focus:border-[var(--brand)]"
            />
          </label>

          {error ? (
            <p className="text-left text-sm text-[var(--danger)]" role="alert">
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={submitting || !username.trim()}
            className="mt-2 min-h-11 rounded-md bg-[var(--brand)] px-4 py-2.5 font-medium text-[var(--brand-ink)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
      </div>
    </div>
  )
}
