import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeftIcon, ChevronRightIcon } from './icons'

export type RowShape = 'thumb' | 'poster'

type RowProps<T> = {
  title: string
  /** Where "Explore all" on the row title leads. */
  titleTo?: string
  /** 16:9 thumbnails or 2:3 posters; decides how many cards fit across. */
  shape?: RowShape
  items?: T[]
  getKey: (item: T) => string
  renderItem: (item: T) => ReactNode
  isLoading?: boolean
  isError?: boolean
  /** Rows with nothing in them are left out unless this is false. */
  hideWhenEmpty?: boolean
  emptyLabel?: string
  /** Extra space reserved under skeleton cards for a caption. */
  skeletonCaption?: boolean
}

const arrowBase =
  'row-arrow absolute inset-y-0 z-10 flex w-[var(--page-x)] items-center justify-center bg-black/55 text-[clamp(1.5rem,2.4vw,2.5rem)] text-white opacity-0 transition-opacity duration-200 hover:bg-black/75 focus-visible:opacity-100 group-hover/row:opacity-100 group-focus-within/row:opacity-100'

/**
 * Horizontal carousel. Cards snap to the page gutter, the next one peeks in
 * from the right edge, arrows appear on hover and touch devices swipe.
 */
export function Row<T>({
  title,
  titleTo,
  shape = 'thumb',
  items,
  getKey,
  renderItem,
  isLoading,
  isError,
  hideWhenEmpty = true,
  emptyLabel = 'Nothing here yet.',
  skeletonCaption = false,
}: RowProps<T>) {
  const scrollerRef = useRef<HTMLUListElement>(null)
  const [edges, setEdges] = useState({ start: true, end: true })
  const count = items?.length ?? 0

  useEffect(() => {
    const node = scrollerRef.current
    if (!node) return

    const update = () => {
      const max = node.scrollWidth - node.clientWidth
      const start = node.scrollLeft <= 4
      const end = node.scrollLeft >= max - 4
      setEdges((prev) => (prev.start === start && prev.end === end ? prev : { start, end }))
    }

    update()
    node.addEventListener('scroll', update, { passive: true })
    const observer = new ResizeObserver(update)
    observer.observe(node)
    return () => {
      node.removeEventListener('scroll', update)
      observer.disconnect()
    }
  }, [count, isLoading])

  if (hideWhenEmpty && !isLoading && !isError && count === 0) return null

  function page(direction: -1 | 1) {
    const node = scrollerRef.current
    if (!node) return
    const gutter = parseFloat(getComputedStyle(node).paddingLeft) || 0
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    node.scrollBy({
      left: direction * (node.clientWidth - gutter * 2),
      behavior: reduceMotion ? 'auto' : 'smooth',
    })
  }

  const heading = (
    <h2 className="m-0 text-[clamp(1rem,1.35vw,1.4rem)] font-bold leading-tight text-[var(--text)]">
      {title}
    </h2>
  )

  return (
    <section className="row group/row relative" data-shape={shape} aria-label={title}>
      <div className="page-x mb-2 flex md:mb-3">
        {titleTo ? (
          <Link
            to={titleTo}
            className="group/title flex items-baseline gap-2 rounded-sm no-underline transition-colors duration-200 hover:text-white"
          >
            {heading}
            <span className="flex translate-x-[-0.5rem] items-center gap-0.5 text-xs font-semibold text-[var(--brand)] opacity-0 transition-[opacity,transform] duration-300 group-hover/title:translate-x-0 group-hover/title:opacity-100 group-focus-visible/title:translate-x-0 group-focus-visible/title:opacity-100 max-md:hidden">
              Explore all
              <ChevronRightIcon className="text-[0.9em]" strokeWidth={3} />
            </span>
            <ChevronRightIcon
              className="self-center text-sm text-[var(--muted)] md:hidden"
              strokeWidth={2.5}
            />
          </Link>
        ) : (
          heading
        )}
      </div>

      {isError ? (
        <p className="page-x m-0 text-sm text-[var(--danger)]">Couldn’t load {title}.</p>
      ) : (
        <div className="relative">
          <ul
            ref={scrollerRef}
            aria-busy={isLoading || undefined}
            className="page-x no-scrollbar m-0 flex snap-x snap-mandatory list-none gap-[var(--gap)] overflow-x-auto overscroll-x-contain py-1.5 [scroll-padding-inline:var(--page-x)]"
          >
            {isLoading ? (
              Array.from({ length: 10 }, (_, index) => (
                <li key={index} className="row-card" aria-hidden>
                  <div
                    className={`skeleton rounded-[4px] ${
                      shape === 'poster' ? 'aspect-[2/3]' : 'aspect-video'
                    }`}
                  />
                  {skeletonCaption ? (
                    <>
                      <div className="skeleton mt-2 h-3 w-4/5 rounded-sm" />
                      <div className="skeleton mt-1.5 h-2.5 w-2/5 rounded-sm" />
                    </>
                  ) : null}
                </li>
              ))
            ) : count > 0 ? (
              items!.map((item) => (
                <li key={getKey(item)} className="row-card">
                  {renderItem(item)}
                </li>
              ))
            ) : (
              <li className="py-6 text-sm text-[var(--muted)]">{emptyLabel}</li>
            )}
          </ul>

          {/* Pointer-only affordances: keyboard focus already scrolls cards into view. */}
          {!edges.start ? (
            <button
              type="button"
              tabIndex={-1}
              aria-label={`Scroll ${title} back`}
              onClick={() => page(-1)}
              className={`${arrowBase} left-0 rounded-r-[4px]`}
            >
              <ChevronLeftIcon strokeWidth={2.5} />
            </button>
          ) : null}
          {!edges.end ? (
            <button
              type="button"
              tabIndex={-1}
              aria-label={`Scroll ${title} forward`}
              onClick={() => page(1)}
              className={`${arrowBase} right-0 rounded-l-[4px]`}
            >
              <ChevronRightIcon strokeWidth={2.5} />
            </button>
          ) : null}
        </div>
      )}
    </section>
  )
}
