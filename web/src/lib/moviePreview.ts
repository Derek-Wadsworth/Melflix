import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind'
import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto'

/** Movies and TV shows have clips; episodes and other kinds do not. */
export function supportsPreview(item: BaseItemDto | null | undefined): boolean {
  return (
    Boolean(item?.Id) &&
    (item?.Type === BaseItemKind.Movie || item?.Type === BaseItemKind.Series)
  )
}

/** Same-origin folder Caddy / Vite serve (see previews/README.md). */
export const PREVIEWS_BASE = (import.meta.env.VITE_PREVIEWS_BASE as string) || '/previews'

export function moviePreviewUrl(itemId: string): string {
  return `${PREVIEWS_BASE.replace(/\/$/, '')}/${encodeURIComponent(itemId)}.mp4`
}

const missing = new Set<string>()
const found = new Set<string>()

/** HEAD-check once per item so missing clips fail closed without retry storms. */
export async function moviePreviewExists(itemId: string): Promise<boolean> {
  if (found.has(itemId)) return true
  if (missing.has(itemId)) return false
  try {
    const res = await fetch(moviePreviewUrl(itemId), { method: 'HEAD' })
    if (res.ok) {
      found.add(itemId)
      return true
    }
  } catch {
    // network / CORS — treat as missing
  }
  missing.add(itemId)
  return false
}
