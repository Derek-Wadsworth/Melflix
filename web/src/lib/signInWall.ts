import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind'
import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto'
import { JELLYFIN_BASE_PATH } from './jellyfin'

/**
 * The sign-in screen has no session, so it can't list the library. Instead it
 * shows posters (Jellyfin serves images anonymously) and profiles remembered
 * from earlier visits on this device.
 */
const WALL_KEY = 'melflix.signInWall'
const PROFILES_KEY = 'melflix.knownProfiles'
const MAX_POSTERS = 200
const MAX_PROFILES = 6

export type WallPoster = { id: string; tag: string }
export type KnownProfile = { id: string; name: string }

function readList(key: string): unknown[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(key) ?? '[]')
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function writeList(key: string, value: unknown[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Storage full or disabled: the sign-in screen falls back to its gradient.
  }
}

function isPair(value: unknown, a: string, b: string): value is Record<string, string> {
  if (!value || typeof value !== 'object') return false
  const record = value as Record<string, unknown>
  return typeof record[a] === 'string' && typeof record[b] === 'string'
}

/** Save a shuffled set of movie and show posters for the next sign-in screen. */
export function rememberWallPosters(items: BaseItemDto[]): void {
  const posters: WallPoster[] = items
    .filter(
      (item) =>
        (item.Type === BaseItemKind.Movie || item.Type === BaseItemKind.Series) &&
        item.Id &&
        item.ImageTags?.Primary,
    )
    .map((item) => ({ id: item.Id!, tag: item.ImageTags!.Primary! }))

  for (let i = posters.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[posters[i], posters[j]] = [posters[j], posters[i]]
  }

  if (posters.length > 0) writeList(WALL_KEY, posters.slice(0, MAX_POSTERS))
}

export function loadWallPosters(): WallPoster[] {
  return readList(WALL_KEY)
    .filter((value) => isPair(value, 'id', 'tag'))
    .map((value) => ({ id: value.id, tag: value.tag }))
}

export function wallPosterUrl(poster: WallPoster, maxWidth = 260): string {
  const params = new URLSearchParams({
    maxWidth: String(maxWidth),
    quality: '85',
    tag: poster.tag,
  })
  return `${JELLYFIN_BASE_PATH}/Items/${encodeURIComponent(poster.id)}/Images/Primary?${params}`
}

/** Most recent first, so the last person to sign in is the first profile shown. */
export function rememberProfile(profile: KnownProfile): void {
  const rest = loadKnownProfiles().filter((known) => known.id !== profile.id)
  writeList(PROFILES_KEY, [profile, ...rest].slice(0, MAX_PROFILES))
}

export function loadKnownProfiles(): KnownProfile[] {
  return readList(PROFILES_KEY)
    .filter((value) => isPair(value, 'id', 'name'))
    .map((value) => ({ id: value.id, name: value.name }))
}
