import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto'
import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind'
import { useHoverPreview } from '../hooks/useHoverPreview'
import { usePlayTarget } from '../hooks/usePlayTarget'
import { getLogoImageUrl, getPosterImageUrl, getWideImage } from '../lib/images'
import { getItemTitle } from '../lib/library'
import { primaryButton, translucentButton } from '../lib/styles'
import { InfoIcon, PlayIcon } from './icons'
import { MoviePreview } from './MoviePreview'
import { TitleLink } from './TitleLink'

const HERO_SCROLL_END_PX = 8

type HeroProps = {
  item?: BaseItemDto
  isLoading?: boolean
  isError?: boolean
}

/*
 * One DOM, two shapes: a full-bleed 16:9 billboard from `sm` up, and an inset
 * rounded poster card on phones.
 */
const section =
  'relative isolate max-sm:px-4 max-sm:pt-[calc(var(--nav-h)+env(safe-area-inset-top)+0.5rem)]'
const frame =
  'relative flex w-full items-end overflow-hidden max-sm:mx-auto max-sm:aspect-[2/3] max-sm:max-h-[72svh] max-sm:rounded-xl max-sm:ring-1 max-sm:ring-white/15 sm:h-[min(56.25vw,88svh)] sm:min-h-[30rem]'
const content =
  'relative z-10 w-full max-sm:px-5 max-sm:pb-6 max-sm:text-center sm:pb-[clamp(6rem,13vw,13rem)] sm:pl-[max(var(--page-x),env(safe-area-inset-left))] sm:pr-[var(--page-x)]'
const actionSize = 'h-11 px-5 text-base max-sm:flex-1 sm:px-7 lg:h-12 lg:px-8 lg:text-lg'

export function Hero({ item, isLoading, isError }: HeroProps) {
  const playTarget = usePlayTarget(item)
  const hoverPreview = useHoverPreview()
  const cardPreviewOpen = Boolean(hoverPreview?.openItemId)
  const [atTop, setAtTop] = useState(() => window.scrollY <= HERO_SCROLL_END_PX)
  /** User paused the hero clip — keep the frozen frame through scroll / card hover. */
  const [previewHeld, setPreviewHeld] = useState(false)

  useEffect(() => {
    const onScroll = () => setAtTop(window.scrollY <= HERO_SCROLL_END_PX)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    setPreviewHeld(false)
  }, [item?.Id])

  if (isLoading) {
    return (
      <section className={section} aria-busy="true" aria-label="Loading featured title">
        <div className={`${frame} skeleton`}>
          <div className={content}>
            <div className="h-12 w-[min(28rem,70%)] rounded bg-white/10 max-sm:mx-auto sm:h-16" />
            <div className="mt-5 hidden h-4 w-[min(34rem,60%)] rounded bg-white/10 sm:block" />
            <div className="mt-2 hidden h-4 w-[min(26rem,45%)] rounded bg-white/10 sm:block" />
            <div className="mt-6 flex gap-3 max-sm:justify-center">
              <div className="h-11 w-28 rounded-[4px] bg-white/10 lg:h-12 lg:w-36" />
              <div className="h-11 w-36 rounded-[4px] bg-white/10 lg:h-12 lg:w-44" />
            </div>
          </div>
        </div>
      </section>
    )
  }

  if (isError || !item) {
    return (
      <section className={section} aria-label="Featured">
        <div
          className={`${frame} bg-[radial-gradient(120%_90%_at_80%_10%,color-mix(in_srgb,var(--brand)_28%,transparent),transparent_60%),linear-gradient(180deg,#1c1c1c,var(--bg))]`}
        >
          <div className={content}>
            <p className="text-[clamp(2.25rem,5.2vw,4.5rem)] font-extrabold leading-none tracking-tight text-white">
              {isError ? 'Can’t reach your library' : 'Your library is empty'}
            </p>
            <p className="mt-4 max-w-xl text-base text-[var(--text)] max-sm:mx-auto sm:text-lg">
              {isError
                ? 'Check that Jellyfin is running, then refresh.'
                : 'Add a few movies, shows or home videos to Jellyfin and they’ll be featured here.'}
            </p>
          </div>
        </div>
      </section>
    )
  }

  const title = getItemTitle(item)
  const wide = getWideImage(item, 1920)
  const poster = getPosterImageUrl(item, 780)
  const logo = getLogoImageUrl(item)
  const genres = (item.Genres ?? []).slice(0, 3)
  const hasWideArt = wide?.kind === 'wide'

  return (
    <section className={section} aria-label="Featured">
      <div className={frame}>
        {wide || poster ? (
          <MoviePreview
            item={item}
            active={
              item.Type === BaseItemKind.Movie &&
              (previewHeld || (atTop && !cardPreviewOpen))
            }
            onHoldChange={setPreviewHeld}
            videoClassName="object-cover object-top sm:h-[calc(100%-1px)] sm:object-[center_18%]"
            controlsClassName="right-2 top-2 sm:right-[max(1rem,env(safe-area-inset-right))] sm:top-[calc(var(--nav-h)+env(safe-area-inset-top)+0.5rem)]"
          >
            <picture>
              {/* Phones get the portrait poster; larger screens the backdrop. */}
              {wide ? <source media="(min-width: 640px)" srcSet={wide.url} /> : null}
              <img
                src={poster ?? wide!.url}
                alt=""
                // Stops a pixel short of the bottom on wide screens so no sliver of
                // artwork can show under the fade at fractional zoom levels.
                className={`absolute inset-0 h-full w-full object-cover object-top sm:h-[calc(100%-1px)] sm:object-[center_18%] ${
                  hasWideArt ? '' : 'sm:scale-110 sm:blur-2xl sm:brightness-[0.6]'
                }`}
              />
            </picture>
          </MoviePreview>
        ) : (
          <div className="absolute inset-0 bg-[radial-gradient(120%_90%_at_80%_10%,color-mix(in_srgb,var(--brand)_28%,transparent),transparent_60%),linear-gradient(180deg,#1c1c1c,var(--bg))]" />
        )}

        {/* Legibility scrims: left-to-right on wide screens, then a fade into the page. */}
        <div className="absolute inset-0 hidden bg-[linear-gradient(90deg,rgba(20,20,20,0.82)_0%,rgba(20,20,20,0.45)_32%,transparent_62%)] sm:block" />
        <div className="absolute inset-0 bg-[linear-gradient(0deg,var(--bg)_0%,rgba(20,20,20,0.82)_16%,rgba(20,20,20,0.35)_34%,transparent_54%)] sm:bg-[linear-gradient(0deg,var(--bg)_0%,rgba(20,20,20,0.86)_8%,rgba(20,20,20,0.6)_18%,rgba(20,20,20,0.28)_32%,transparent_50%)]" />

        <div className={content}>
          {/* On phones the poster artwork already carries the title. */}
          <h1 className={`m-0 ${poster ? 'max-sm:sr-only' : ''}`}>
            {logo ? (
              <img
                src={logo}
                alt={title}
                className="max-h-[min(24svh,11rem)] w-auto max-w-[min(34rem,42vw)] object-contain object-left-bottom drop-shadow-[0_2px_12px_rgba(0,0,0,0.6)] max-sm:mx-auto max-sm:max-h-24 max-sm:max-w-[78%] max-sm:object-bottom"
              />
            ) : (
              <span className="block max-w-[min(46rem,60vw)] text-[clamp(2.25rem,5.4vw,5.25rem)] font-extrabold leading-[1.02] tracking-[-0.03em] text-white [text-shadow:0_2px_18px_rgba(0,0,0,0.55)] [text-wrap:balance] max-sm:mx-auto max-sm:max-w-full max-sm:text-4xl">
                {title}
              </span>
            )}
          </h1>

          {genres.length > 0 ? (
            <p className="mt-3 text-sm font-medium text-white sm:hidden">
              {genres.join(' • ')}
            </p>
          ) : null}

          {item.Overview ? (
            <p className="mt-4 line-clamp-2 max-w-[36rem] text-[clamp(1rem,1.25vw,1.3rem)] leading-snug text-white [text-shadow:0_1px_8px_rgba(0,0,0,0.7)] max-sm:hidden">
              {item.Overview}
            </p>
          ) : null}

          <div className="mt-5 flex gap-3 max-sm:mx-auto max-sm:max-w-sm sm:mt-6">
            {playTarget.targetId ? (
              <Link
                to={`/watch/${playTarget.targetId}`}
                className={`${primaryButton} ${actionSize}`}
              >
                <PlayIcon className="text-[1.35em]" />
                {playTarget.resuming ? 'Resume' : 'Play'}
              </Link>
            ) : playTarget.isLoading ? (
              <span
                aria-hidden
                className={`${primaryButton} ${actionSize} opacity-50`}
              >
                <PlayIcon className="text-[1.35em]" />
                Play
              </span>
            ) : null}
            <TitleLink itemId={item.Id!} className={`${translucentButton} ${actionSize}`}>
              <InfoIcon className="text-[1.35em]" />
              More Info
            </TitleLink>
          </div>
        </div>
      </div>
    </section>
  )
}
