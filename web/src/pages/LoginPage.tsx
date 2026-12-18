import {
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
} from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { SignInBackdrop } from '../components/SignInBackdrop'
import { UserAvatar } from '../components/UserAvatar'
import { EyeIcon, EyeOffIcon, InfoIcon, LockIcon } from '../components/icons'
import { loadAvatarId } from '../lib/avatars'
import { loadKnownProfiles, loadWallPosters, type KnownProfile } from '../lib/signInWall'

const HIGHLIGHTS = [
  'Pick up where you left off on any device',
  'Press play together, perfectly in sync',
  'Movies, shows, music and favourite creators in one place',
]

/** Staggers the entrance animation of each block. */
function riseDelay(ms: number): CSSProperties {
  return { '--delay': `${ms}ms` } as CSSProperties
}

export function LoginPage() {
  const { status, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from =
    (location.state as { from?: string } | null)?.from &&
    (location.state as { from?: string }).from !== '/login'
      ? (location.state as { from: string }).from
      : '/'

  const posters = useMemo(() => loadWallPosters(), [])
  const profiles = useMemo(() => loadKnownProfiles(), [])

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [capsLock, setCapsLock] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [attempts, setAttempts] = useState(0)
  const [submitting, setSubmitting] = useState(false)
  const usernameRef = useRef<HTMLInputElement>(null)
  const passwordRef = useRef<HTMLInputElement>(null)

  if (status === 'authenticated') {
    return <Navigate to={from} replace />
  }

  function pickProfile(profile: KnownProfile | null) {
    setError(null)
    if (profile) {
      setUsername(profile.name)
      passwordRef.current?.focus()
    } else {
      setUsername('')
      usernameRef.current?.focus()
    }
  }

  function trackCapsLock(event: KeyboardEvent<HTMLInputElement>) {
    setCapsLock(event.getModifierState('CapsLock'))
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      await login(username.trim(), password)
      navigate(from, { replace: true })
    } catch {
      setError('That username and password didn’t match. Check them and try again.')
      setAttempts((count) => count + 1)
      setPassword('')
      passwordRef.current?.focus()
    } finally {
      setSubmitting(false)
    }
  }

  const selectedName = username.trim().toLowerCase()

  return (
    <div className="relative flex min-h-svh flex-col overflow-hidden bg-[#0a0a0a] text-white">
      <SignInBackdrop posters={posters} />

      <header className="page-x relative z-10 flex h-[var(--nav-h)] items-center justify-between pt-[env(safe-area-inset-top)]">
        <span className="text-[1.75rem] font-extrabold leading-none tracking-[-0.04em] text-[var(--brand)] drop-shadow-[0_2px_18px_rgba(212,99,63,0.45)] md:text-[2rem]">
          MelFlix
        </span>
        <span className="hidden items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-white/70 backdrop-blur-md sm:inline-flex">
          <LockIcon className="text-sm text-[var(--brand)]" />
          Private screening room
        </span>
      </header>

      <main className="page-x relative z-10 mx-auto grid w-full max-w-[90rem] flex-1 items-center gap-12 py-10 lg:grid-cols-[minmax(0,1fr)_28rem] lg:gap-16 xl:gap-24">
        <section className="hidden lg:block">
          <p
            className="signin-rise m-0 text-sm font-semibold uppercase tracking-[0.28em] text-[var(--brand)]"
            style={riseDelay(80)}
          >
            Your library, tonight
          </p>
          <h1
            className="signin-rise m-0 mt-5 text-[clamp(3rem,5.2vw,5.25rem)] font-extrabold leading-[0.95] tracking-[-0.045em]"
            style={riseDelay(160)}
          >
            Movie night,
            <br />
            <span className="bg-[linear-gradient(100deg,#f4a06b_0%,var(--brand)_45%,#c2412d_100%)] bg-clip-text text-transparent">
              made for two.
            </span>
          </h1>
          <p
            className="signin-rise m-0 mt-6 max-w-[34rem] text-lg leading-relaxed text-white/70"
            style={riseDelay(240)}
          >
            Everything you own, beautifully arranged. Settle in, pick something, and let the
            evening take care of itself.
          </p>
          <ul
            className="signin-rise m-0 mt-10 flex list-none flex-col gap-3.5 p-0"
            style={riseDelay(320)}
          >
            {HIGHLIGHTS.map((line) => (
              <li key={line} className="flex items-center gap-3 text-[0.95rem] text-white/80">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--brand)] shadow-[0_0_12px_var(--brand)]" />
                {line}
              </li>
            ))}
          </ul>
        </section>

        {status === 'loading' ? (
          <div
            className="skeleton h-[26rem] w-full max-w-[28rem] justify-self-center rounded-2xl lg:justify-self-end"
            role="status"
            aria-label="Loading MelFlix"
          />
        ) : (
          <form
            onSubmit={(event) => void onSubmit(event)}
            className="signin-card signin-rise relative w-full max-w-[28rem] justify-self-center rounded-2xl bg-[rgba(16,16,16,0.72)] p-7 shadow-[0_40px_100px_-30px_rgba(0,0,0,0.95),0_0_80px_-40px_var(--brand)] backdrop-blur-2xl sm:p-10 lg:justify-self-end"
            style={riseDelay(120)}
          >
            <h2 className="m-0 text-[1.85rem] font-bold tracking-[-0.02em]">Sign in</h2>
            <p className="m-0 mt-1.5 text-sm text-white/60">
              Welcome back. Your seat is saved.
            </p>

            {profiles.length > 0 ? (
              <fieldset className="m-0 mt-7 border-0 p-0">
                <legend className="mb-3 p-0 text-xs font-semibold uppercase tracking-[0.16em] text-white/50">
                  Who’s watching?
                </legend>
                <div className="flex flex-wrap gap-4">
                  {profiles.map((profile) => {
                    const selected = profile.name.toLowerCase() === selectedName
                    return (
                      <button
                        key={profile.id}
                        type="button"
                        onClick={() => pickProfile(profile)}
                        aria-pressed={selected}
                        className="group flex w-16 flex-col items-center gap-2 rounded-lg border-0 bg-transparent p-0 text-white"
                      >
                        <span
                          className={`flex h-[3.875rem] w-[3.875rem] shrink-0 items-center justify-center rounded-full transition-[box-shadow,transform] duration-200 group-hover:scale-105 ${
                            selected
                              ? 'shadow-[0_0_0_2px_var(--brand),0_0_24px_-4px_var(--brand)]'
                              : 'shadow-[0_0_0_1px_rgba(255,255,255,0.18)] group-hover:shadow-[0_0_0_2px_rgba(255,255,255,0.6)]'
                          }`}
                        >
                          <UserAvatar
                            avatarId={loadAvatarId(profile.id)}
                            size="md"
                            className="!h-14 !w-14"
                            alt=""
                          />
                        </span>
                        <span
                          className={`max-w-full truncate text-xs font-medium ${
                            selected ? 'text-white' : 'text-white/60 group-hover:text-white'
                          }`}
                        >
                          {profile.name}
                        </span>
                      </button>
                    )
                  })}
                  <button
                    type="button"
                    onClick={() => pickProfile(null)}
                    className="group flex w-16 flex-col items-center gap-2 rounded-lg border-0 bg-transparent p-0 text-white"
                  >
                    <span className="flex h-[3.875rem] w-[3.875rem] items-center justify-center rounded-full border border-dashed border-white/30 text-2xl font-light text-white/60 transition-colors duration-200 group-hover:border-white/70 group-hover:text-white">
                      +
                    </span>
                    <span className="text-xs font-medium text-white/60 group-hover:text-white">
                      Other
                    </span>
                  </button>
                </div>
              </fieldset>
            ) : null}

            <div className="mt-7 flex flex-col gap-4">
              <FloatingField
                id="signin-username"
                label="Username"
                inputRef={usernameRef}
                value={username}
                onChange={setUsername}
                autoComplete="username"
                autoCapitalize="none"
                autoFocus={profiles.length === 0}
                onKeyUp={trackCapsLock}
              />
              <FloatingField
                id="signin-password"
                label="Password"
                type={showPassword ? 'text' : 'password'}
                inputRef={passwordRef}
                value={password}
                onChange={setPassword}
                autoComplete="current-password"
                onKeyUp={trackCapsLock}
                trailing={
                  <button
                    type="button"
                    onClick={() => setShowPassword((shown) => !shown)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                    className="flex h-10 w-10 items-center justify-center rounded-md border-0 bg-transparent text-lg text-white/55 transition-colors hover:text-white"
                  >
                    {showPassword ? <EyeOffIcon /> : <EyeIcon />}
                  </button>
                }
              />
            </div>

            {capsLock ? (
              <p className="m-0 mt-2.5 text-xs font-medium text-[#f0b37e]">Caps Lock is on.</p>
            ) : null}

            {error ? (
              <p
                key={attempts}
                role="alert"
                className="signin-shake m-0 mt-4 flex items-start gap-2.5 rounded-lg border border-[var(--danger)]/30 bg-[var(--danger)]/10 px-3.5 py-3 text-sm leading-snug text-[#ffc2c2]"
              >
                <InfoIcon className="mt-px shrink-0 text-base text-[var(--danger)]" />
                {error}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={submitting || !username.trim()}
              className="mt-6 inline-flex h-[3.25rem] w-full items-center justify-center gap-2.5 rounded-lg border-0 bg-[linear-gradient(135deg,#ec8a5e_0%,var(--brand)_45%,#b8452b_100%)] text-base font-bold text-[var(--brand-ink)] shadow-[0_12px_32px_-12px_var(--brand)] transition-[filter,transform,box-shadow] duration-200 hover:brightness-110 hover:shadow-[0_16px_40px_-10px_var(--brand)] active:scale-[0.99] disabled:pointer-events-none disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  Signing in…
                </>
              ) : (
                'Sign in'
              )}
            </button>

            <p className="m-0 mt-7 flex items-start gap-2 border-t border-white/10 pt-5 text-xs leading-relaxed text-white/45">
              <LockIcon className="mt-px shrink-0 text-sm" />
              Accounts are managed by your Jellyfin server. Ask the server admin if you need
              access or forgot your password.
            </p>
          </form>
        )}
      </main>

      <footer className="page-x relative z-10 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-center text-xs text-white/35 lg:text-left">
        MelFlix · Private streaming for your own library
      </footer>
    </div>
  )
}

type FloatingFieldProps = {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  inputRef?: Ref<HTMLInputElement>
  type?: string
  autoComplete?: string
  autoCapitalize?: string
  autoFocus?: boolean
  onKeyUp?: (event: KeyboardEvent<HTMLInputElement>) => void
  trailing?: ReactNode
}

/** Input whose label sits inside it and floats up once there is focus or text. */
function FloatingField({
  id,
  label,
  value,
  onChange,
  inputRef,
  type = 'text',
  autoComplete,
  autoCapitalize,
  autoFocus,
  onKeyUp,
  trailing,
}: FloatingFieldProps) {
  return (
    <div className="relative">
      <input
        id={id}
        ref={inputRef}
        name={id}
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyUp={onKeyUp}
        autoComplete={autoComplete}
        autoCapitalize={autoCapitalize}
        autoFocus={autoFocus}
        spellCheck={false}
        placeholder=" "
        className={`peer h-14 w-full rounded-lg border border-white/15 bg-white/[0.045] px-4 pb-1.5 pt-5 text-[0.95rem] text-white transition-[border-color,background-color,box-shadow] duration-200 hover:border-white/30 focus:border-[var(--brand)] focus:bg-white/[0.07] focus:shadow-[0_0_0_4px_color-mix(in_srgb,var(--brand)_22%,transparent)] focus-visible:outline-none ${
          trailing ? 'pr-12' : ''
        }`}
      />
      <label
        htmlFor={id}
        className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[0.95rem] text-white/50 transition-all duration-200 peer-focus:top-[1.05rem] peer-focus:text-[0.7rem] peer-focus:font-semibold peer-focus:tracking-wide peer-focus:text-[var(--brand)] peer-[:not(:placeholder-shown)]:top-[1.05rem] peer-[:not(:placeholder-shown)]:text-[0.7rem] peer-[:not(:placeholder-shown)]:font-semibold peer-[:not(:placeholder-shown)]:tracking-wide"
      >
        {label}
      </label>
      {trailing ? <div className="absolute right-2 top-1/2 -translate-y-1/2">{trailing}</div> : null}
    </div>
  )
}
