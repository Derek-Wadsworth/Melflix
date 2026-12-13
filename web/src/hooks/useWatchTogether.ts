import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import {
  connectWatchRoom,
  createWatchRoom,
  sendWatchMessage,
  watchSharePath,
  watchShareUrl,
  type WatchMember,
  type WatchServerMessage,
} from '../lib/watchTogether'

const DRIFT_SEC = 1.5

export type RemotePlaybackEvent = {
  kind: 'play' | 'pause' | 'seek' | 'state'
  positionSec: number
  playing: boolean
  updatedAt: number
  seq: number
}

type UseWatchTogetherOptions = {
  itemId: string
  /** When false, never open a socket (e.g. still loading the title). */
  enabled?: boolean
}

/**
 * Join or create a watch-together room keyed by ?room= on the watch URL.
 * Either member can publish play/pause/seek; remote events are delivered via
 * `onRemote` so the player can apply them without echoing.
 */
export function useWatchTogether({ itemId, enabled = true }: UseWatchTogetherOptions) {
  const { session } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const roomFromUrl = (searchParams.get('room') ?? '').trim().toUpperCase()

  const [roomCode, setRoomCode] = useState<string | null>(roomFromUrl || null)
  const [connected, setConnected] = useState(false)
  const [members, setMembers] = useState<WatchMember[]>([])
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const socketRef = useRef<WebSocket | null>(null)
  const lastSeqRef = useRef(0)
  const onRemoteRef = useRef<((event: RemotePlaybackEvent) => void) | null>(null)
  const selfIdRef = useRef(session?.userId ?? '')

  useEffect(() => {
    selfIdRef.current = session?.userId ?? ''
  }, [session?.userId])

  useEffect(() => {
    setRoomCode(roomFromUrl || null)
  }, [roomFromUrl])

  const setRemoteHandler = useCallback((handler: ((event: RemotePlaybackEvent) => void) | null) => {
    onRemoteRef.current = handler
  }, [])

  const handleMessage = useCallback((message: WatchServerMessage) => {
    if (message.type === 'error') {
      setError(message.message)
      return
    }

    if (message.type === 'hello') {
      selfIdRef.current = message.userId
      return
    }

    if (message.type === 'member_join' || message.type === 'member_leave') {
      setMembers(message.members)
      return
    }

    if (message.type === 'state') {
      lastSeqRef.current = message.seq
      setMembers(message.members)
      onRemoteRef.current?.({
        kind: 'state',
        positionSec: message.positionSec,
        playing: message.playing,
        updatedAt: message.updatedAt,
        seq: message.seq,
      })
      return
    }

    if (message.type === 'play' || message.type === 'pause' || message.type === 'seek') {
      if (message.seq <= lastSeqRef.current) return
      lastSeqRef.current = message.seq
      if (message.userId === selfIdRef.current) return
      onRemoteRef.current?.({
        kind: message.type,
        positionSec: message.positionSec,
        playing: message.playing,
        updatedAt: message.updatedAt,
        seq: message.seq,
      })
    }
  }, [])

  // Connect whenever the URL has a room code.
  useEffect(() => {
    if (!enabled || !roomFromUrl || !session?.accessToken || !itemId) {
      return
    }

    setError(null)
    const socket = connectWatchRoom(roomFromUrl, session.accessToken, itemId, {
      onOpen: () => setConnected(true),
      onClose: () => setConnected(false),
      onError: () => setError('Watch-together connection failed.'),
      onMessage: handleMessage,
    })
    socketRef.current = socket

    return () => {
      socketRef.current = null
      setConnected(false)
      socket.close()
    }
  }, [enabled, roomFromUrl, session?.accessToken, itemId, handleMessage])

  const publishPlay = useCallback((positionSec: number) => {
    sendWatchMessage(socketRef.current, { type: 'play', positionSec })
  }, [])

  const publishPause = useCallback((positionSec: number) => {
    sendWatchMessage(socketRef.current, { type: 'pause', positionSec })
  }, [])

  const publishSeek = useCallback((positionSec: number, playing: boolean) => {
    sendWatchMessage(socketRef.current, { type: 'seek', positionSec, playing })
  }, [])

  const createAndShare = useCallback(async () => {
    if (!session?.accessToken || !itemId || busy) return null
    setBusy(true)
    setError(null)
    try {
      const room = await createWatchRoom(session.accessToken, itemId)
      const path = watchSharePath(itemId, room.code)
      navigate(path, { replace: true })
      const url = watchShareUrl(itemId, room.code)
      try {
        await navigator.clipboard.writeText(url)
      } catch {
        // Clipboard may be denied; URL is still in the address bar.
      }
      setRoomCode(room.code)
      return { code: room.code, url }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start Watch together.')
      return null
    } finally {
      setBusy(false)
    }
  }, [busy, itemId, navigate, session?.accessToken])

  const copyLink = useCallback(async () => {
    if (!roomCode || !itemId) return false
    try {
      await navigator.clipboard.writeText(watchShareUrl(itemId, roomCode))
      return true
    } catch {
      return false
    }
  }, [itemId, roomCode])

  const leave = useCallback(() => {
    socketRef.current?.close()
    socketRef.current = null
    setConnected(false)
    setMembers([])
    setRoomCode(null)
    navigate(`/watch/${itemId}`, { replace: true })
  }, [itemId, navigate])

  return {
    roomCode,
    connected,
    members,
    error,
    busy,
    active: Boolean(roomFromUrl),
    driftThresholdSec: DRIFT_SEC,
    createAndShare,
    copyLink,
    leave,
    publishPlay,
    publishPause,
    publishSeek,
    setRemoteHandler,
  }
}

export type WatchTogetherApi = ReturnType<typeof useWatchTogether>
