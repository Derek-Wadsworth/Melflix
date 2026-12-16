import { useEffect, useId, useRef, useState, type MouseEvent } from 'react'
import { Link } from 'react-router-dom'
import { primaryButton, translucentButton } from '../lib/styles'
import {
  formatPublishedDate,
  truncateYoutubeTitle,
  youtubeWatchPath,
  type YouTubeVideo,
} from '../lib/youtube'
import { loadYoutubeIframeApi, type YoutubePlayer } from '../lib/youtubeIframeApi'
import { PauseIcon, PlayIcon, VolumeIcon } from './icons'

const HERO_SCROLL_END_PX = 8

type MusicHeroProps = {
  video?: YouTubeVideo
  isLoading?: boolean
  isError?: boolean
}

const section =
  'relative isolate max-sm:px-4 max-sm:pt-[calc(var(--nav-h)+env(safe-area-inset-top)+0.5rem)]'
const frame =
  'relative flex w-full items-end overflow-hidden max-sm:mx-auto max-sm:aspect-[2/3] max-sm:max-h-[72svh] max-sm:rounded-xl max-sm:ring-1 max-sm:ring-white/15 sm:h-[min(56.25vw,88svh)] sm:min-h-[30rem]'
const content =
  'relative z-10 w-full max-sm:px-5 max-sm:pb-6 max-sm:text-center sm:pb-[clamp(6rem,13vw,13rem)] sm:pl-[max(var(--page-x),env(safe-area-inset-left))] sm:pr-[var(--page-x)]'
const actionSize = 'h-11 px-5 text-base max-sm:flex-1 sm:px-7 lg:h-12 lg:px-8 lg:text-lg'

/**
 * Billboard hero for Music — same layout language as the home Hero, with a
 * YouTube IFrame API preview (pause freezes the frame; mute does not remount).
 */
export function MusicHero({ video, isLoading, isError }: MusicHeroProps) {
  const mountId = useId().replace(/:/g, '')
  const hostRef = useRef<HTMLDivElement>(null)
  const playerRef = useRef<YoutubePlayer | null>(null)
  const holdRef = useRef(false)

  const [atTop, setAtTop] = useState(() => window.scrollY <= HERO_SCROLL_END_PX)
  const [paused, setPaused] = useState(false)
  const [muted, setMuted] = useState(true)
  const [showing, setShowing] = useState(false)
  const [previewHeld, setPreviewHeld] = useState(false)
  const [reduceMotion, setReduceMotion] = useState(() =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )

  const setHold = (held: boolean) => {
    holdRef.current = held
    setPreviewHeld(held)
  }

  useEffect(() => {
    const onScroll = () => setAtTop(window.scrollY <= HERO_SCROLL_END_PX)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = () => setReduceMotion(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  useEffect(() => {
    setPaused(false)
    setMuted(true)
    setShowing(false)
    setHold(false)
  }, [video?.id])

  // Keep the player while at top, or while the user has paused (frozen frame).
  const wantPlayer = Boolean(video && !reduceMotion && (previewHeld || atTop))

  useEffect(() => {
    if (!wantPlayer || !video || !hostRef.current) {
      playerRef.current?.destroy()
      playerRef.current = null
      setShowing(false)
      if (!holdRef.current) {
        setPaused(false)
        setHold(false)
      }
      return
    }

    let cancelled = false

    void loadYoutubeIframeApi()
      .then((YT) => {
        if (cancelled || !hostRef.current) return

        playerRef.current?.destroy()
        playerRef.current = null
        hostRef.current.replaceChildren()
        const mount = document.createElement('div')
        mount.id = `melflix-yt-${mountId}`
        mount.className =
          'absolute left-1/2 top-1/2 h-[56.25vw] min-h-full w-[177.78%] min-w-full -translate-x-1/2 -translate-y-1/2'
        hostRef.current.appendChild(mount)

        const player = new YT.Player(mount, {
          videoId: video.id,
          width: '100%',
          height: '100%',
          playerVars: {
            autoplay: 1,
            // Prefer sound like the home hero; fall back to mute if the browser blocks it.
            mute: 0,
            controls: 0,
            rel: 0,
            modestbranding: 1,
            playsinline: 1,
            iv_load_policy: 3,
            disablekb: 1,
            fs: 0,
            loop: 1,
            playlist: video.id,
            origin: window.location.origin,
          },
          events: {
            onReady: (event) => {
              if (cancelled) return
              const player = event.target
              // Same pattern as MoviePreview: try unmuted, then mute + play.
              try {
                player.unMute()
                player.setVolume?.(100)
              } catch {
                // ignore
              }
              if (holdRef.current) {
                player.pauseVideo()
                setPaused(true)
                setMuted(player.isMuted())
                setShowing(true)
                return
              }
              player.playVideo()
              window.setTimeout(() => {
                if (cancelled || playerRef.current !== player) return
                if (player.isMuted()) {
                  // Autoplay-with-sound blocked — keep preview alive muted.
                  player.mute()
                  setMuted(true)
                  player.playVideo()
                } else {
                  setMuted(false)
                }
                setShowing(true)
              }, 250)
            },
            onStateChange: (event) => {
              if (cancelled) return
              if (event.data === YT.PlayerState.PLAYING) {
                setPaused(false)
                setMuted(event.target.isMuted())
                if (!holdRef.current) setHold(false)
                setShowing(true)
              }
              if (event.data === YT.PlayerState.PAUSED && holdRef.current) {
                setPaused(true)
              }
              if (event.data === YT.PlayerState.ENDED) {
                setShowing(false)
                setPaused(false)
                setHold(false)
                event.target.destroy()
                playerRef.current = null
              }
            },
          },
        })
        playerRef.current = player
      })
      .catch(() => {
        if (!cancelled) setShowing(false)
      })

    return () => {
      cancelled = true
      playerRef.current?.destroy()
      playerRef.current = null
    }
  }, [wantPlayer, video?.id, mountId])

  // When returning to the top after a non-held teardown, resume is handled by remount.
  // When held and still mounted, pause stays until the user hits play.

  const togglePause = (event: MouseEvent) => {
    event.preventDefault()
    event.stopPropagation()
    const player = playerRef.current
    if (!player || !showing) return
    if (paused) {
      player.playVideo()
      setPaused(false)
      setHold(false)
    } else {
      player.pauseVideo()
      setPaused(true)
      setHold(true)
    }
  }

  const toggleMute = (event: MouseEvent) => {
    event.preventDefault()
    event.stopPropagation()
    const player = playerRef.current
    if (!player || !showing) return
    if (player.isMuted()) {
      player.unMute()
      setMuted(false)
    } else {
      player.mute()
      setMuted(true)
    }
  }

  if (isLoading) {
    return (
      <section className={section} aria-busy="true" aria-label="Loading featured track">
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

  if (isError || !video) {
    return (
      <section className={section} aria-label="Music">
        <div
          className={`${frame} bg-[radial-gradient(120%_90%_at_80%_10%,color-mix(in_srgb,var(--brand)_28%,transparent),transparent_60%),linear-gradient(180deg,#1c1c1c,var(--bg))]`}
        >
          <div className={content}>
            <p className="text-[clamp(2.25rem,5.2vw,4.5rem)] font-extrabold leading-none tracking-tight text-white">
              Music
            </p>
            <p className="mt-4 max-w-xl text-base text-[var(--text)] max-sm:mx-auto sm:text-lg">
              {isError
                ? 'Couldn’t load playlists. Check your connection and try again.'
                : 'Add genre playlist ids in musicPlaylists.ts to feature tracks here.'}
            </p>
          </div>
        </div>
      </section>
    )
  }

  const published = formatPublishedDate(video.publishedAt)
  const overview =
    video.description?.replace(/\s+/g, ' ').trim().slice(0, 220) ||
    `${video.channelName} · Genre mixes from MelFlix Music.`

  return (
    <section className={section} aria-label="Featured track">
      <div className={frame}>
        <img
          src={video.thumbnailUrl.replace(/hqdefault/, 'maxresdefault')}
          alt=""
          className={`absolute inset-0 h-full w-full object-cover object-center transition-opacity duration-500 sm:h-[calc(100%-1px)] ${
            showing ? 'opacity-0' : 'opacity-100'
          }`}
          onError={(event) => {
            const img = event.currentTarget
            if (img.src !== video.thumbnailUrl) img.src = video.thumbnailUrl
          }}
        />

        <div
          ref={hostRef}
          className={`pointer-events-none absolute inset-0 overflow-hidden transition-opacity duration-500 ${
            showing ? 'opacity-100' : 'opacity-0'
          }`}
          aria-hidden
        />

        <div className="absolute inset-0 hidden bg-[linear-gradient(90deg,rgba(20,20,20,0.82)_0%,rgba(20,20,20,0.45)_32%,transparent_62%)] sm:block" />
        <div className="absolute inset-0 bg-[linear-gradient(0deg,var(--bg)_0%,rgba(20,20,20,0.82)_16%,rgba(20,20,20,0.35)_34%,transparent_54%)] sm:bg-[linear-gradient(0deg,var(--bg)_0%,rgba(20,20,20,0.86)_8%,rgba(20,20,20,0.6)_18%,rgba(20,20,20,0.28)_32%,transparent_50%)]" />

        {showing ? (
          <div className="absolute right-2 top-2 z-20 flex gap-2 sm:right-[max(1rem,env(safe-area-inset-right))] sm:top-[calc(var(--nav-h)+env(safe-area-inset-top)+0.5rem)]">
            <button
              type="button"
              aria-label={paused ? 'Play preview' : 'Pause preview'}
              title={paused ? 'Play' : 'Pause'}
              onClick={togglePause}
              className="flex h-8 w-8 items-center justify-center rounded-full border-0 bg-black/55 text-base text-white backdrop-blur-[2px] hover:bg-black/80 sm:h-9 sm:w-9"
            >
              {paused ? <PlayIcon /> : <PauseIcon />}
            </button>
            <button
              type="button"
              aria-label={muted ? 'Unmute preview' : 'Mute preview'}
              title={muted ? 'Unmute' : 'Mute'}
              onClick={toggleMute}
              className="flex h-8 w-8 items-center justify-center rounded-full border-0 bg-black/55 text-base text-white backdrop-blur-[2px] hover:bg-black/80 sm:h-9 sm:w-9"
            >
              <VolumeIcon level={muted ? 'muted' : 'high'} />
            </button>
          </div>
        ) : null}

        <div className={content}>
          <p className="m-0 text-sm font-semibold uppercase tracking-[0.14em] text-white/80 max-sm:mx-auto">
            MelFlix Music
          </p>
          <h1 className="m-0 mt-2">
            <span className="line-clamp-2 block max-w-[min(46rem,60vw)] text-[clamp(2.25rem,5.4vw,5.25rem)] font-extrabold leading-[1.02] tracking-[-0.03em] text-white [text-shadow:0_2px_18px_rgba(0,0,0,0.55)] [text-wrap:balance] max-sm:mx-auto max-sm:max-w-full max-sm:text-4xl">
              {truncateYoutubeTitle(video.title)}
            </span>
          </h1>

          <p className="mt-3 text-sm font-medium text-white sm:hidden">
            {[video.channelName, published].filter(Boolean).join(' · ')}
          </p>

          <p className="mt-4 line-clamp-2 max-w-[36rem] text-[clamp(1rem,1.25vw,1.3rem)] leading-snug text-white [text-shadow:0_1px_8px_rgba(0,0,0,0.7)] max-sm:hidden">
            {overview}
            {video.description && video.description.length > 220 ? '…' : ''}
          </p>

          <div className="mt-5 flex gap-3 max-sm:mx-auto max-sm:max-w-sm sm:mt-6">
            <Link
              to={youtubeWatchPath(video.id)}
              state={{ video, backTo: '/music' }}
              className={`${primaryButton} ${actionSize}`}
            >
              <PlayIcon className="text-[1.35em]" />
              Play
            </Link>
            <a href="#music-genres" className={`${translucentButton} ${actionSize}`}>
              Browse genres
            </a>
          </div>
        </div>
      </div>
    </section>
  )
}
