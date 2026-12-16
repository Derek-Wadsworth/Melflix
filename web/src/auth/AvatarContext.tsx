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
  DEFAULT_AVATAR_ID,
  loadAvatarId,
  saveAvatarId,
} from '../lib/avatars'
import { useAuth } from './AuthContext'

type AvatarContextValue = {
  avatarId: string
  setSavedAvatarId: (avatarId: string) => void
}

const AvatarContext = createContext<AvatarContextValue | null>(null)

export function AvatarProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth()
  const userId = session?.userId
  const [avatarId, setAvatarId] = useState(DEFAULT_AVATAR_ID)

  useEffect(() => {
    if (!userId) {
      setAvatarId(DEFAULT_AVATAR_ID)
      return
    }
    setAvatarId(loadAvatarId(userId))
  }, [userId])

  const setSavedAvatarId = useCallback(
    (nextId: string) => {
      if (!userId) return
      saveAvatarId(userId, nextId)
      setAvatarId(nextId)
    },
    [userId],
  )

  const value = useMemo(
    () => ({ avatarId, setSavedAvatarId }),
    [avatarId, setSavedAvatarId],
  )

  return <AvatarContext.Provider value={value}>{children}</AvatarContext.Provider>
}

export function useAvatar() {
  const ctx = useContext(AvatarContext)
  if (!ctx) throw new Error('useAvatar must be used within AvatarProvider')
  return ctx
}
