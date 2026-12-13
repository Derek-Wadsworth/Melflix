import { useLayoutEffect } from 'react'

/**
 * Freezes page scrolling while a modal is open, without the page jumping
 * sideways when the scrollbar disappears. The page keeps its scroll position.
 */
export function useScrollLock(active = true) {
  useLayoutEffect(() => {
    if (!active) return

    const root = document.documentElement
    const { body } = document
    const scrollbarWidth = window.innerWidth - root.clientWidth
    const previousOverflow = body.style.overflow
    const previousPadding = body.style.paddingRight

    body.style.overflow = 'hidden'
    if (scrollbarWidth > 0) {
      body.style.paddingRight = `${scrollbarWidth}px`
      // Fixed elements (the nav) read this to stay put as well.
      root.style.setProperty('--scroll-lock-pad', `${scrollbarWidth}px`)
    }

    return () => {
      body.style.overflow = previousOverflow
      body.style.paddingRight = previousPadding
      root.style.removeProperty('--scroll-lock-pad')
    }
  }, [active])
}
