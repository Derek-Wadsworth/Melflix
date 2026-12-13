import { useLocation, type Location } from 'react-router-dom'

/**
 * Title details open as a modal over whatever page the user was on. The page
 * underneath is remembered in history state so it stays mounted (and keeps its
 * scroll position) while the modal is open.
 */
export type DetailLocationState = {
  backgroundLocation?: Location
}

export function isTitlePath(pathname: string): boolean {
  return /^\/title\/[^/]+\/?$/.test(pathname)
}

export function titlePath(itemId: string): string {
  return `/title/${itemId}`
}

/** Link/navigate options that open a title in the detail modal. */
export function useDetailNavigation(): {
  state: DetailLocationState | undefined
  replace: boolean
} {
  const location = useLocation()
  const existing = (location.state as DetailLocationState | null)?.backgroundLocation
  // Already inside the modal: swap its content and keep the same page behind it.
  const insideDetail = isTitlePath(location.pathname)
  const background = existing ?? (insideDetail ? undefined : location)

  return {
    state: background ? { backgroundLocation: background } : undefined,
    replace: insideDetail,
  }
}
