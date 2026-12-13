import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { primaryButton } from '../lib/styles'

const field =
  'h-12 rounded-[4px] border border-white/25 bg-[#2b2b2b] px-4 text-base text-white transition-colors duration-200 hover:border-white/50'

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
      <div
        className="flex min-h-svh items-center justify-center bg-[var(--bg)] px-4"
        role="status"
        aria-label="Loading MelFlix"
      >
        <div className="skeleton h-[22rem] w-full max-w-md rounded-md" />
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
    <div className="relative flex min-h-svh flex-col bg-[var(--bg)]">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(90%_70%_at_50%_0%,color-mix(in_srgb,var(--brand)_26%,transparent),transparent_65%),linear-gradient(180deg,#1b1b1b_0%,var(--bg)_60%)]"
      />

      <header className="page-x relative flex h-[var(--nav-h)] items-center pt-[env(safe-area-inset-top)]">
        <span className="text-[1.65rem] font-extrabold leading-none tracking-[-0.04em] text-[var(--brand)] md:text-[1.85rem]">
          MelFlix
        </span>
      </header>

      <main className="relative flex flex-1 items-center justify-center px-4 pb-16 pt-6">
        <form
          onSubmit={(event) => void onSubmit(event)}
          className="flex w-full max-w-md flex-col gap-5 rounded-md bg-black/70 px-6 py-10 sm:px-12 sm:py-12"
        >
          <div>
            <h1 className="m-0 text-3xl font-bold text-white">Sign In</h1>
            <p className="m-0 mt-2 text-sm text-[var(--muted)]">
              Use your Jellyfin username and password.
            </p>
          </div>

          <label className="flex flex-col gap-1.5 text-sm font-medium text-[var(--text)]">
            Username
            <input
              name="username"
              autoComplete="username"
              autoCapitalize="none"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              required
              className={field}
            />
          </label>

          <label className="flex flex-col gap-1.5 text-sm font-medium text-[var(--text)]">
            Password
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className={field}
            />
          </label>

          {error ? (
            <p className="m-0 text-sm text-[var(--danger)]" role="alert">
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={submitting || !username.trim()}
            className={`${primaryButton} mt-2 h-12 border-0 text-base`}
          >
            {submitting ? 'Signing in…' : 'Sign In'}
          </button>
        </form>
      </main>
    </div>
  )
}
