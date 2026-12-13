import type { AuthedUser } from './types.js'

/**
 * Validate a Jellyfin access token by calling Users/Me.
 * Accepts Bearer tokens from MelFlix session storage.
 */
export async function validateJellyfinToken(
  jellyfinBaseUrl: string,
  token: string,
): Promise<AuthedUser | null> {
  const trimmed = token.trim()
  if (!trimmed) return null

  const base = jellyfinBaseUrl.replace(/\/$/, '')
  const url = `${base}/Users/Me`

  try {
    const res = await fetch(url, {
      headers: {
        'X-Emby-Token': trimmed,
        Authorization: `MediaBrowser Token="${trimmed}"`,
        Accept: 'application/json',
      },
    })
    if (!res.ok) return null
    const data = (await res.json()) as { Id?: string; Name?: string }
    if (!data.Id || !data.Name) return null
    return { userId: data.Id, userName: data.Name }
  } catch {
    return null
  }
}

export function extractBearerToken(header: string | undefined): string | null {
  if (!header) return null
  const match = /^Bearer\s+(.+)$/i.exec(header.trim())
  return match?.[1]?.trim() || null
}
