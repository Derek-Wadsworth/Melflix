/**
 * Shared mute for MelFlix movie previews (home hero + hover cards).
 * Explicit mute/unmute on any preview is remembered until the opposite action.
 */

const STORAGE_KEY = 'melflix.previewMuted'

const listeners = new Set<() => void>()

function readStored(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

let muted = typeof window === 'undefined' ? false : readStored()

export function getPreviewMuted(): boolean {
  return muted
}

export function setPreviewMuted(next: boolean): void {
  if (muted === next) return
  muted = next
  try {
    localStorage.setItem(STORAGE_KEY, next ? '1' : '0')
  } catch {
    // ignore quota / private mode
  }
  for (const listener of listeners) listener()
}

export function subscribePreviewMuted(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
