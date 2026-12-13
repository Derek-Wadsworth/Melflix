import Fastify from 'fastify'
import websocket from '@fastify/websocket'
import { extractBearerToken, validateJellyfinToken } from './auth.js'
import {
  applyClientEvent,
  createRoom,
  joinRoom,
  leaveRoom,
  sendTo,
  sweepEmptyRooms,
} from './rooms.js'
import type { ClientMessage } from './types.js'

const PORT = Number(process.env.PORT || 3001)
const JELLYFIN_URL =
  process.env.JELLYFIN_URL?.replace(/\/$/, '') || 'http://localhost:8096'

const app = Fastify({ logger: true })
await app.register(websocket)

app.get('/health', async () => ({ ok: true }))

app.post<{ Body: { itemId?: string } }>('/api/watch/rooms', async (request, reply) => {
  const token = extractBearerToken(request.headers.authorization)
  if (!token) {
    return reply.code(401).send({ error: 'Missing Authorization Bearer token.' })
  }

  const user = await validateJellyfinToken(JELLYFIN_URL, token)
  if (!user) {
    return reply.code(401).send({ error: 'Invalid MelFlix / Jellyfin session.' })
  }

  const itemId = request.body?.itemId?.trim()
  if (!itemId) {
    return reply.code(400).send({ error: 'itemId is required.' })
  }

  const room = createRoom(itemId)
  return { code: room.code, itemId: room.itemId }
})

app.get('/api/watch', { websocket: true }, (socket, request) => {
  const query = request.query as {
    room?: string
    token?: string
    itemId?: string
  }

  void (async () => {
    const roomCode = query.room?.trim().toUpperCase()
    const token = query.token?.trim()
    const itemId = query.itemId?.trim()

    if (!roomCode || !token || !itemId) {
      sendTo(socket, {
        type: 'error',
        message: 'room, token, and itemId query params are required.',
      })
      socket.close()
      return
    }

    const user = await validateJellyfinToken(JELLYFIN_URL, token)
    if (!user) {
      sendTo(socket, { type: 'error', message: 'Invalid MelFlix / Jellyfin session.' })
      socket.close()
      return
    }

    const joined = joinRoom(roomCode, itemId, user, socket)
    if (!joined.ok) {
      sendTo(socket, { type: 'error', message: joined.message })
      socket.close()
      return
    }

    sendTo(socket, { type: 'hello', userId: user.userId, userName: user.userName })
    sendTo(socket, {
      type: 'state',
      seq: joined.state.seq,
      itemId: joined.state.itemId,
      positionSec: joined.state.positionSec,
      playing: joined.state.playing,
      updatedAt: joined.state.updatedAt,
      members: joined.state.members,
    })
  })()

  socket.on('message', (raw) => {
    let parsed: ClientMessage
    try {
      parsed = JSON.parse(String(raw)) as ClientMessage
    } catch {
      sendTo(socket, { type: 'error', message: 'Invalid JSON message.' })
      return
    }

    if (parsed.type !== 'play' && parsed.type !== 'pause' && parsed.type !== 'seek') {
      sendTo(socket, { type: 'error', message: 'Unknown message type.' })
      return
    }

    if (typeof parsed.positionSec !== 'number' || !Number.isFinite(parsed.positionSec)) {
      sendTo(socket, { type: 'error', message: 'positionSec must be a number.' })
      return
    }

    if (parsed.type === 'seek') {
      applyClientEvent(socket, {
        type: 'seek',
        positionSec: parsed.positionSec,
        playing: Boolean(parsed.playing),
      })
      return
    }

    applyClientEvent(socket, {
      type: parsed.type,
      positionSec: parsed.positionSec,
    })
  })

  socket.on('close', () => {
    leaveRoom(socket)
  })
})

setInterval(sweepEmptyRooms, 60_000).unref()

try {
  await app.listen({ port: PORT, host: '0.0.0.0' })
  app.log.info(`MelFlix API listening on :${PORT} (Jellyfin at ${JELLYFIN_URL})`)
} catch (err) {
  app.log.error(err)
  process.exit(1)
}
