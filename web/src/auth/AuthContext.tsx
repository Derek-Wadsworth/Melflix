import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  createJellyfinApi,
  fetchCurrentUser,
  loginWithPassword,
  logoutJellyfin,
} from '../lib/jellyfin'
import {
  clearSession,
  loadSession,
  saveSession,
  type MelFlixSession,
} from '../lib/session'
import { rememberProfile } from '../lib/signInWall'

type AuthStatus = 'loading' | 'authenticated' | 'anonymous'

type AuthContextValue = {
  status: AuthStatus
  session: MelFlixSession | null
  login: (username: string, password: string) => Promise<void>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading')
  const [session, setSession] = useState<MelFlixSession | null>(null)

  useEffect(() => {
    let cancelled = false

    async function restore() {
      const stored = loadSession()
      if (!stored) {
        if (!cancelled) {
          createJellyfinApi()
          setSession(null)
          setStatus('anonymous')
        }
        return
      }

      try {
        const api = createJellyfinApi(stored.accessToken)
        const user = await fetchCurrentUser(api)
        if (cancelled) return

        const next: MelFlixSession = {
          accessToken: stored.accessToken,
          userId: user.Id ?? stored.userId,
          userName: user.Name ?? stored.userName,
          serverId: stored.serverId,
        }
        saveSession(next)
        rememberProfile({ id: next.userId, name: next.userName })
        setSession(next)
        setStatus('authenticated')
      } catch {
        clearSession()
        createJellyfinApi()
        if (!cancelled) {
          setSession(null)
          setStatus('anonymous')
        }
      }
    }

    void restore()
    return () => {
      cancelled = true
    }
  }, [])

  const login = useCallback(async (username: string, password: string) => {
    const { user, accessToken } = await loginWithPassword(username, password)
    const next: MelFlixSession = {
      accessToken,
      userId: user.Id!,
      userName: user.Name!,
    }
    saveSession(next)
    rememberProfile({ id: next.userId, name: next.userName })
    setSession(next)
    setStatus('authenticated')
  }, [])

  const logout = useCallback(async () => {
    try {
      await logoutJellyfin()
    } catch {
      // Still clear local session if Jellyfin is unreachable.
    } finally {
      clearSession()
      setSession(null)
      setStatus('anonymous')
    }
  }, [])

  const value = useMemo(
    () => ({ status, session, login, logout }),
    [status, session, login, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider')
  }
  return ctx
}
