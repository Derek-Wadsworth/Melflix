import type { WebSocket } from 'ws'
import type { RoomMember, RoomState, ServerMessage } from './types.js'

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const EMPTY_ROOM_TTL_MS = 10 * 60 * 1000

type SocketMeta = {
  userId: string
  userName: string
  roomCode: string
}

type Room = {
  code: string
  itemId: string
  positionSec: number
  playing: boolean
  updatedAt: number
  seq: number
  sockets: Map<WebSocket, SocketMeta>
  emptySince: number | null
}

const rooms = new Map<string, Room>()

function randomCode(length = 4): string {
  let code = ''
  for (let i = 0; i < length; i += 1) {
    code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)]!
  }
  return code
}

export function createRoom(itemId: string): RoomState {
  let code = randomCode()
  while (rooms.has(code)) code = randomCode()

  const now = Date.now()
  const room: Room = {
    code,
    itemId,
    positionSec: 0,
    playing: false,
    updatedAt: now,
    seq: 0,
    sockets: new Map(),
    emptySince: now,
  }
  rooms.set(code, room)
  return toPublicState(room)
}

export function getRoom(code: string): Room | undefined {
  return rooms.get(code.toUpperCase())
}

function toPublicState(room: Room): RoomState {
  const members: RoomMember[] = []
  const seen = new Set<string>()
  for (const meta of room.sockets.values()) {
    if (seen.has(meta.userId)) continue
    seen.add(meta.userId)
    members.push({ userId: meta.userId, userName: meta.userName })
  }
  return {
    code: room.code,
    itemId: room.itemId,
    positionSec: room.positionSec,
    playing: room.playing,
    updatedAt: room.updatedAt,
    seq: room.seq,
    members,
  }
}

function send(socket: WebSocket, message: ServerMessage) {
  if (socket.readyState === socket.OPEN) {
    socket.send(JSON.stringify(message))
  }
}

function broadcast(room: Room, message: ServerMessage, except?: WebSocket) {
  for (const socket of room.sockets.keys()) {
    if (socket === except) continue
    send(socket, message)
  }
}

export function joinRoom(
  code: string,
  itemId: string,
  user: { userId: string; userName: string },
  socket: WebSocket,
): { ok: true; state: RoomState } | { ok: false; message: string } {
  const room = getRoom(code)
  if (!room) return { ok: false, message: 'Room not found.' }
  if (room.itemId !== itemId) {
    return { ok: false, message: 'This link is for a different title.' }
  }

  // One live socket per user per room: drop the previous connection.
  for (const [existing, meta] of room.sockets) {
    if (meta.userId === user.userId && existing !== socket) {
      room.sockets.delete(existing)
      try {
        existing.close(4000, 'Replaced by a new session')
      } catch {
        // ignore
      }
    }
  }

  room.sockets.set(socket, {
    userId: user.userId,
    userName: user.userName,
    roomCode: room.code,
  })
  room.emptySince = null

  const state = toPublicState(room)
  const member = { userId: user.userId, userName: user.userName }
  broadcast(room, { type: 'member_join', member, members: state.members }, socket)

  return { ok: true, state }
}

export function leaveRoom(socket: WebSocket) {
  for (const room of rooms.values()) {
    const meta = room.sockets.get(socket)
    if (!meta) continue
    room.sockets.delete(socket)
    const state = toPublicState(room)
    broadcast(room, {
      type: 'member_leave',
      userId: meta.userId,
      members: state.members,
    })
    if (room.sockets.size === 0) {
      room.emptySince = Date.now()
    }
    return
  }
}

export function applyClientEvent(
  socket: WebSocket,
  event: { type: 'play' | 'pause' | 'seek'; positionSec: number; playing?: boolean },
): void {
  for (const room of rooms.values()) {
    const meta = room.sockets.get(socket)
    if (!meta) continue

    room.seq += 1
    room.positionSec = Math.max(0, event.positionSec)
    if (event.type === 'play') room.playing = true
    else if (event.type === 'pause') room.playing = false
    else room.playing = event.playing ?? room.playing
    room.updatedAt = Date.now()

    const message: ServerMessage = {
      type: event.type,
      seq: room.seq,
      positionSec: room.positionSec,
      playing: room.playing,
      updatedAt: room.updatedAt,
      userId: meta.userId,
      userName: meta.userName,
    }
    broadcast(room, message)
    return
  }
}

export function sendTo(socket: WebSocket, message: ServerMessage) {
  send(socket, message)
}

/** Drop rooms that have been empty longer than the TTL. */
export function sweepEmptyRooms() {
  const now = Date.now()
  for (const [code, room] of rooms) {
    if (room.sockets.size === 0 && room.emptySince != null && now - room.emptySince > EMPTY_ROOM_TTL_MS) {
      rooms.delete(code)
    }
  }
}
