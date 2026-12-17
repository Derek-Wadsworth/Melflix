import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from 'react'
import { createPortal } from 'react-dom'
import { Link, useLocation } from 'react-router-dom'
import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto'
import { HoverPreviewContext, type HoverPreviewApi } from '../hooks/useHoverPreview'
import { useItemActions } from '../hooks/useItemActions'
import { usePlayTarget } from '../hooks/usePlayTarget'
import { getLogoImageUrl, getWideImage } from '../lib/images'
import { getItemTitle, getProgressPercent } from '../lib/library'
import { roundButton, roundPlayButton } from '../lib/styles'
import { Artwork } from './Artwork'
import { CheckIcon, ChevronDownIcon, PlayIcon, PlusIcon, ThumbUpIcon } from './icons'
import { MetaLine } from './MetaLine'
import { MoviePreview } from './MoviePreview'
import { TitleLink } from './TitleLink'

/** How long the pointer or focus must rest on a card before the preview opens. */
const OPEN_DELAY_MS = 600
/** Grace period for the pointer to travel from the card onto the preview. */
const CLOSE_DELAY_MS = 120
const EDGE = 8

type ActivePreview = {
  item: BaseItemDto
  anchor: HTMLElement
  /** Where the card was on screen when the preview opened. */
  rect: DOMRect
  /** Page gutter around the card's row or grid, in pixels. */
  gutter: number
}

function gutterOf(anchor: HTMLElement): number {
  const padded = anchor.closest('.page-x')
  return padded ? parseFloat(getComputedStyle(padded).paddingLeft) || EDGE : EDGE
}

function canHover(): boolean {
  return window.matchMedia('(hover: hover) and (pointer: fine)').matches
}

/**
 * Owns the single hover preview for every card below it. Cards ask for a
 * preview through `useHoverPreview`; the panel itself is portalled to <body> so
 * it can grow past the edges of its carousel.
 */
export function HoverPreviewProvider({ children }: { children: ReactNode }) {
  const [active, setActive] = useState<ActivePreview | null>(null)
  const activeRef = useRef<ActivePreview | null>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const openTimer = useRef<number | null>(null)
  const closeTimer = useRef<number | null>(null)
  const pendingId = useRef<string | null>(null)
  const lastScrollAt = useRef(0)

  const show = useCallback((next: ActivePreview | null) => {
    activeRef.current = next
    setActive(next)
  }, [])

  const cancelOpen = useCallback(() => {
    if (openTimer.current != null) window.clearTimeout(openTimer.current)
    openTimer.current = null
    pendingId.current = null
  }, [])

  const cancelClose = useCallback(() => {
    if (closeTimer.current != null) window.clearTimeout(closeTimer.current)
    closeTimer.current = null
  }, [])

  const close = useCallback(() => {
    cancelOpen()
    cancelClose()
    show(null)
  }, [cancelClose, cancelOpen, show])

  const scheduleClose = useCallback(() => {
    cancelClose()
    closeTimer.current = window.setTimeout(() => show(null), CLOSE_DELAY_MS)
  }, [cancelClose, show])

  const request = useCallback<HoverPreviewApi['request']>(
    (item, anchor, source) => {
      if (source === 'pointer' && !canHover()) return
      if (!item.Id) return
      cancelClose()
      if (activeRef.current?.item.Id === item.Id) return
      cancelOpen()
      pendingId.current = item.Id

      const open = () => {
        // Wait for any carousel scroll (e.g. focus scrolling a card into view) to settle.
        if (Date.now() - lastScrollAt.current < 150) {
          openTimer.current = window.setTimeout(open, 150)
          return
        }
        openTimer.current = null
        pendingId.current = null
        if (!anchor.isConnected) return
        show({
          item,
          anchor,
          rect: anchor.getBoundingClientRect(),
          gutter: gutterOf(anchor),
        })
      }
      openTimer.current = window.setTimeout(open, OPEN_DELAY_MS)
    },
    [cancelClose, cancelOpen, show],
  )

  const release = useCallback<HoverPreviewApi['release']>(
    (itemId) => {
      if (pendingId.current === itemId) cancelOpen()
      if (activeRef.current?.item.Id === itemId) scheduleClose()
    },
    [cancelOpen, scheduleClose],
  )

  const focusPreview = useCallback(() => {
    const target = panelRef.current?.querySelector<HTMLElement>('[data-preview-focus]')
    if (!target) return false
    cancelClose()
    target.focus()
    return true
  }, [cancelClose])

  // The preview is pinned to where its card was, so any scroll or resize dismisses it.
  useEffect(() => {
    const onScroll = () => {
      lastScrollAt.current = Date.now()
      if (activeRef.current) close()
    }
    const onResize = () => {
      if (activeRef.current) close()
    }
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      const current = activeRef.current
      if (event.key !== 'Escape' || !current) return
      if (panelRef.current?.contains(document.activeElement)) current.anchor.focus()
      close()
    }
    window.addEventListener('scroll', onScroll, { capture: true, passive: true })
    window.addEventListener('resize', onResize)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('scroll', onScroll, { capture: true })
      window.removeEventListener('resize', onResize)
      document.removeEventListener('keydown', onKeyDown)
      if (openTimer.current != null) window.clearTimeout(openTimer.current)
      if (closeTimer.current != null) window.clearTimeout(closeTimer.current)
    }
  }, [close])

  // Navigating to another page always dismisses it.
  const { key: locationKey } = useLocation()
  useEffect(() => close, [close, locationKey])

  const openItemId = active?.item.Id ?? null
  const api = useMemo<HoverPreviewApi>(
    () => ({ request, release, close, focusPreview, openItemId }),
    [request, release, close, focusPreview, openItemId],
  )

  return (
    <HoverPreviewContext.Provider value={api}>
      {children}
      {active
        ? createPortal(
            <PreviewPanel
              key={active.item.Id}
              panelRef={panelRef}
              active={active}
              onPointerEnter={cancelClose}
              onPointerLeave={scheduleClose}
              onFocusLeave={scheduleClose}
              onClose={close}
            />,
            document.body,
          )
        : null}
    </HoverPreviewContext.Provider>
  )
}

type PreviewPanelProps = {
  panelRef: RefObject<HTMLDivElement | null>
  active: ActivePreview
  onPointerEnter: () => void
  onPointerLeave: () => void
  onFocusLeave: () => void
  onClose: () => void
}

function PreviewPanel({
  panelRef,
  active,
  onPointerEnter,
  onPointerLeave,
  onFocusLeave,
  onClose,
}: PreviewPanelProps) {
  const { item, anchor, rect, gutter } = active
  const title = getItemTitle(item)
  const playTarget = usePlayTarget(item)
  const actions = useItemActions(item)

  const wide = getWideImage(item, 720)
  const logo = wide && !wide.titled ? getLogoImageUrl(item, 320) : undefined
  const progress = getProgressPercent(item)
  const genres = (item.Genres ?? []).slice(0, 3)

  // Grow out of the card: ~1.3x its width, kept inside the viewport.
  const viewportWidth = document.documentElement.clientWidth
  const width = Math.round(
    Math.min(Math.max(rect.width * 1.3, 320), Math.min(440, viewportWidth - EDGE * 2)),
  )
  const centerX = rect.left + rect.width / 2
  // Stay inside the page gutters when there is room, so edge cards open inward.
  const inset = viewportWidth - width >= gutter * 2 ? gutter : EDGE
  const left = Math.round(
    Math.min(Math.max(centerX - width / 2, inset), viewportWidth - width - inset),
  )

  useLayoutEffect(() => {
    const panel = panelRef.current
    if (!panel) return
    const height = panel.offsetHeight
    const centerY = rect.top + rect.height / 2
    const navBottom = document.querySelector('header')?.getBoundingClientRect().bottom ?? 0
    const minTop = navBottom + EDGE
    const maxTop = window.innerHeight - height - EDGE
    // Centred on the card (slightly high), below the nav, and fully on screen.
    let top = Math.min(centerY - height * 0.45, maxTop)
    top = Math.max(top, Math.min(minTop, maxTop))
    top = Math.round(Math.max(top, EDGE))
    panel.style.top = `${top}px`
    const originX = ((centerX - left) / width) * 100
    const originY = Math.min(Math.max(((centerY - top) / height) * 100, 0), 100)
    panel.style.transformOrigin = `${originX}% ${originY}%`
  }, [centerX, left, panelRef, rect, width])

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'Tab') return
    const focusable = Array.from(
      event.currentTarget.querySelectorAll<HTMLElement>(
        'a[href]:not([tabindex="-1"]), button:not([disabled])',
      ),
    )
    const first = focusable[0]
    const last = focusable[focusable.length - 1]
    if (event.shiftKey && document.activeElement === first) {
      // Back out to the card the preview belongs to.
      event.preventDefault()
      anchor.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      // Hand focus back to the card so Tab continues to the next one.
      anchor.focus()
    }
  }

  return (
    <div
      ref={panelRef}
      role="group"
      aria-label={`${title} preview`}
      className="hover-preview fixed z-[45] overflow-hidden rounded-md bg-[#181818] shadow-[0_12px_40px_rgba(0,0,0,0.75)] ring-1 ring-white/10"
      style={{
        left,
        top: rect.top,
        width,
        ['--from-scale' as string]: (rect.width / width).toFixed(3),
      }}
      onMouseEnter={onPointerEnter}
      onMouseLeave={onPointerLeave}
      onBlur={(event) => {
        const next = event.relatedTarget as Node | null
        if (next && (event.currentTarget.contains(next) || next === anchor)) return
        onFocusLeave()
      }}
      onClick={(event) => {
        // Following any link inside (play, more info) dismisses the preview.
        // Focus goes back to the card first so the detail modal can return it there.
        if ((event.target as Element).closest('a')) {
          anchor.focus({ preventScroll: true })
          onClose()
        }
      }}
      onKeyDown={onKeyDown}
    >
      <TitleLink
        itemId={item.Id!}
        tabIndex={-1}
        aria-hidden
        className="relative block aspect-video overflow-hidden bg-[var(--surface)] no-underline"
      >
        <MoviePreview item={item} active>
          {wide ? (
            <Artwork url={wide.url} fit={wide.kind === 'poster' ? 'frame' : 'cover'} eager />
          ) : (
            <span className="absolute inset-0 bg-[linear-gradient(155deg,#2e2e2e,#191919)]" />
          )}
          {!wide || !wide.titled ? (
            <>
              <span className="absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-[#181818] via-black/30 to-transparent" />
              {logo ? (
                <img
                  src={logo}
                  alt=""
                  className="absolute bottom-[10%] left-4 max-h-[36%] max-w-[55%] object-contain object-left-bottom drop-shadow-[0_1px_6px_rgba(0,0,0,0.7)]"
                />
              ) : (
                <span className="absolute inset-x-4 bottom-3 line-clamp-2 text-lg font-bold leading-tight text-white [text-shadow:0_1px_6px_rgba(0,0,0,0.8)]">
                  {title}
                </span>
              )}
            </>
          ) : null}
        </MoviePreview>
        {progress != null ? (
          <span className="absolute inset-x-0 bottom-0 z-[1] h-[3px] bg-white/30">
            <span
              className="block h-full bg-[var(--brand)]"
              style={{ width: `${Math.max(progress, 2)}%` }}
            />
          </span>
        ) : null}
      </TitleLink>

      <div className="p-4">
        <div className="flex items-center gap-2">
          {playTarget.targetId ? (
            <Link
              data-preview-focus
              to={`/watch/${playTarget.targetId}`}
              aria-label={`${playTarget.resuming ? 'Resume' : 'Play'} ${title}`}
              title={playTarget.resuming ? 'Resume' : 'Play'}
              className={`${roundPlayButton} h-10 w-10 text-xl`}
            >
              <PlayIcon />
            </Link>
          ) : null}
          <button
            type="button"
            data-preview-focus={playTarget.targetId ? undefined : true}
            onClick={() => void actions.toggleFavorite()}
            aria-label={actions.favorite ? 'Remove from My List' : 'Add to My List'}
            title={actions.favorite ? 'Remove from My List' : 'Add to My List'}
            className={`${roundButton} h-10 w-10 text-xl`}
          >
            {actions.favorite ? <CheckIcon /> : <PlusIcon />}
          </button>
          <button
            type="button"
            onClick={() => void actions.toggleLiked()}
            aria-label={actions.liked ? 'Remove like' : 'Like'}
            title={actions.liked ? 'Remove like' : 'I like this'}
            className={`${roundButton} h-10 w-10 text-lg`}
          >
            <ThumbUpIcon filled={actions.liked} />
          </button>
          <TitleLink
            itemId={item.Id!}
            aria-label={`More info about ${title}`}
            title="More info"
            className={`${roundButton} ml-auto h-10 w-10 text-xl no-underline`}
          >
            <ChevronDownIcon />
          </TitleLink>
        </div>

        {actions.error ? (
          <p role="alert" className="m-0 mt-2 text-xs text-[var(--danger)]">
            {actions.error}
          </p>
        ) : null}

        <MetaLine item={item} className="mt-3.5" />

        {genres.length > 0 ? (
          <p className="m-0 mt-2 text-sm text-white">{genres.join(' • ')}</p>
        ) : null}
      </div>
    </div>
  )
}
