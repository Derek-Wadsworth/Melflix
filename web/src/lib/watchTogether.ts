/** Same-origin MelFlix extras API (Vite / Caddy). */
export const API_BASE = (import.meta.env.VITE_API_BASE as string) || '/api'

export type WatchMember = {
  userId: string
  userName: string
}

export type WatchRoomState = {
  seq: number
  itemId: string
  positionSec: number
  playing: boolean
  updatedAt: number
  members: WatchMember[]
}

export type WatchServerMessage =
  | { type: 'hello'; userId: string; userName: string }
  | ({ type: 'state' } & WatchRoomState)
  | {
      type: 'play' | 'pause' | 'seek'
      seq: number
      positionSec: number
      playing: boolean
      updatedAt: number
      userId: string
      userName: string
    }
  | { type: 'member_join'; member: WatchMember; members: WatchMember[] }
  | { type: 'member_leave'; userId: string; members: WatchMember[] }
  | { type: 'error'; message: string }

export type WatchClientMessage =
  | { type: 'play'; positionSec: number }
  | { type: 'pause'; positionSec: number }
  | { type: 'seek'; positionSec: number; playing: boolean }

export async function createWatchRoom(
  accessToken: string,
  itemId: string,
): Promise<{ code: string; itemId: string }> {
  const res = await fetch(`${API_BASE}/watch/rooms`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ itemId }),
  })
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: string } | null
    throw new Error(body?.error || `Could not create a room (${res.status}).`)
  }
  return (await res.json()) as { code: string; itemId: string }
}

function watchSocketUrl(room: string, token: string, itemId: string): string {
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
  const params = new URLSearchParams({ room, token, itemId })
  return `${proto}//${window.location.host}${API_BASE}/watch?${params.toString()}`
}

export type WatchSocketHandlers = {
  onMessage: (message: WatchServerMessage) => void
  onOpen?: () => void
  onClose?: () => void
  onError?: () => void
}

/** Open a watch-together WebSocket. Caller must close() when done. */
export function connectWatchRoom(
  room: string,
  token: string,
  itemId: string,
  handlers: WatchSocketHandlers,
): WebSocket {
  const socket = new WebSocket(watchSocketUrl(room, token, itemId))

  socket.addEventListener('open', () => handlers.onOpen?.())
  socket.addEventListener('close', () => handlers.onClose?.())
  socket.addEventListener('error', () => handlers.onError?.())
  socket.addEventListener('message', (event) => {
    try {
      const message = JSON.parse(String(event.data)) as WatchServerMessage
      handlers.onMessage(message)
    } catch {
      // ignore malformed frames
    }
  })

  return socket
}

export function sendWatchMessage(socket: WebSocket | null, message: WatchClientMessage) {
  if (!socket || socket.readyState !== WebSocket.OPEN) return
  socket.send(JSON.stringify(message))
}

export function watchSharePath(itemId: string, roomCode: string): string {
  return `/watch/${itemId}?room=${encodeURIComponent(roomCode)}`
}

export function watchShareUrl(itemId: string, roomCode: string): string {
  return `${window.location.origin}${watchSharePath(itemId, roomCode)}`
}
