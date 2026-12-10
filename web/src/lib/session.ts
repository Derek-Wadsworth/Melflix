const SESSION_KEY = 'melflix.session'
const DEVICE_ID_KEY = 'melflix.deviceId'

export type MelFlixSession = {
  accessToken: string
  userId: string
  userName: string
  serverId?: string
}

export function getDeviceId(): string {
  const existing = localStorage.getItem(DEVICE_ID_KEY)
  if (existing) return existing

  const id = crypto.randomUUID()
  localStorage.setItem(DEVICE_ID_KEY, id)
  return id
}

export function loadSession(): MelFlixSession | null {
  const raw = localStorage.getItem(SESSION_KEY)
  if (!raw) return null

  try {
    const parsed = JSON.parse(raw) as MelFlixSession
    if (!parsed.accessToken || !parsed.userId || !parsed.userName) return null
    return parsed
  } catch {
    return null
  }
}

export function saveSession(session: MelFlixSession): void {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session))
}

export function clearSession(): void {
  localStorage.removeItem(SESSION_KEY)
}
