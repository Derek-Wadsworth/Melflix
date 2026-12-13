export type RoomMember = {
  userId: string
  userName: string
}

export type RoomState = {
  code: string
  itemId: string
  positionSec: number
  playing: boolean
  updatedAt: number
  seq: number
  members: RoomMember[]
}

export type ClientMessage =
  | { type: 'play'; positionSec: number }
  | { type: 'pause'; positionSec: number }
  | { type: 'seek'; positionSec: number; playing: boolean }

export type ServerMessage =
  | { type: 'hello'; userId: string; userName: string }
  | {
      type: 'state'
      seq: number
      itemId: string
      positionSec: number
      playing: boolean
      updatedAt: number
      members: RoomMember[]
    }
  | {
      type: 'play' | 'pause' | 'seek'
      seq: number
      positionSec: number
      playing: boolean
      updatedAt: number
      userId: string
      userName: string
    }
  | { type: 'member_join'; member: RoomMember; members: RoomMember[] }
  | { type: 'member_leave'; userId: string; members: RoomMember[] }
  | { type: 'error'; message: string }

export type AuthedUser = {
  userId: string
  userName: string
}
