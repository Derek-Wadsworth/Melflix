import { createContext, useContext } from 'react'
import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto'

export type HoverPreviewApi = {
  /** A card was hovered or keyboard-focused: open its preview after a short delay. */
  request: (item: BaseItemDto, anchor: HTMLElement, source: 'pointer' | 'focus') => void
  /** Pointer or focus left the card. */
  release: (itemId: string) => void
  /** Close right away (navigation, Escape). */
  close: () => void
  /** Move keyboard focus into the open preview. False when nothing is open. */
  focusPreview: () => boolean
  /** Id of the item whose preview is currently open. */
  openItemId: string | null
}

export const HoverPreviewContext = createContext<HoverPreviewApi | null>(null)

/** Null outside a HoverPreviewProvider, where cards simply don't preview. */
export function useHoverPreview(): HoverPreviewApi | null {
  return useContext(HoverPreviewContext)
}
