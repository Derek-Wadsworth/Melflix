/**
 * Folder-based MelFlix profile avatars.
 * Drop images into web/public/avatars/<category>/ — each folder is a picker category.
 */
import catalog from 'virtual:avatar-catalog'

export type AvatarCategoryId = string

export type AvatarCategory = {
  id: AvatarCategoryId
  name: string
  description: string
}

export type AvatarDef = {
  id: string
  name: string
  category: AvatarCategoryId
  src: string
}

export const AVATAR_CATEGORIES: AvatarCategory[] = catalog.categories

export const AVATARS: AvatarDef[] = catalog.avatars

const EMPTY_AVATAR: AvatarDef = {
  id: '',
  name: 'No avatar',
  category: '',
  src: '',
}

export const DEFAULT_AVATAR_ID = AVATARS[0]?.id ?? ''

export function getAvatarById(id: string | null | undefined): AvatarDef {
  return AVATARS.find((avatar) => avatar.id === id) ?? AVATARS[0] ?? EMPTY_AVATAR
}

export function avatarsInCategory(category: AvatarCategoryId): AvatarDef[] {
  return AVATARS.filter((avatar) => avatar.category === category)
}

export function avatarStorageKey(userId: string): string {
  return `melflix.avatar.${userId}`
}

export function loadAvatarId(userId: string): string {
  try {
    const stored = localStorage.getItem(avatarStorageKey(userId))
    if (stored && AVATARS.some((avatar) => avatar.id === stored)) return stored
  } catch {
    // ignore
  }
  return DEFAULT_AVATAR_ID
}

export function saveAvatarId(userId: string, avatarId: string): void {
  if (!AVATARS.some((avatar) => avatar.id === avatarId)) return
  localStorage.setItem(avatarStorageKey(userId), avatarId)
}
