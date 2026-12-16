import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type MouseEvent,
  type ReactNode,
} from 'react'
import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind'
import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto'
import { moviePreviewExists, moviePreviewUrl } from '../lib/moviePreview'
import {
  getPreviewMuted,
  setPreviewMuted,
  subscribePreviewMuted,
} from '../lib/previewMute'
import { PauseIcon, PlayIcon, VolumeIcon } from './icons'

type MoviePreviewProps = {
  item: BaseItemDto
  /** When false the clip is torn down and artwork shows. */
  active: boolean
  /** Extra classes for the <video> (object-position differs on the hero). */
  videoClassName?: string
  /**
   * Position of pause/mute. Hero should clear the fixed nav
   * (`top-[calc(var(--nav-h)+…)]`); hover panels keep the default.
   */
  controlsClassName?: string
  /**
   * True after the user hits pause (frozen frame). Parent can keep `active`
   * so scroll / card hover does not tear the clip down. Cleared on play or end.
   */
  onHoldChange?: (held: boolean) => void
  children: ReactNode
}

/**
 * One-shot movie clip over artwork. Pause / mute sit in the top-right while the
 * clip is on screen. Does not loop; `active` flipping off then on starts again.
 */
export function MoviePreview({
  item,
  active,
  videoClassName = 'object-cover',
  controlsClassName = 'right-2 top-2 sm:right-3 sm:top-3',
  onHoldChange,
  children,
}: MoviePreviewProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const holdRef = useRef(false)
  const [hasFile, setHasFile] = useState(false)
  const [showing, setShowing] = useState(false)
  const [paused, setPaused] = useState(false)
  const preferredMuted = useSyncExternalStore(
    subscribePreviewMuted,
    getPreviewMuted,
    () => false,
  )
  /** Browser blocked unmuted autoplay on this clip; does not change the saved preference. */
  const [autoplayMuted, setAutoplayMuted] = useState(false)
  const muted = preferredMuted || autoplayMuted
  const [reduceMotion, setReduceMotion] = useState(() =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )

  const isMovie = item.Type === BaseItemKind.Movie && Boolean(item.Id)
  const wantClip = active && isMovie && !reduceMotion

  const setHold = (held: boolean) => {
    if (holdRef.current === held) return
    holdRef.current = held
    onHoldChange?.(held)
  }

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = () => setReduceMotion(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  useEffect(() => {
    if (!wantClip || !item.Id) {
      setHasFile(false)
      return
    }
    let cancelled = false
    void moviePreviewExists(item.Id).then((ok) => {
      if (!cancelled) setHasFile(ok)
    })
    return () => {
      cancelled = true
    }
  }, [item.Id, wantClip])

  useEffect(() => {
    const video = videoRef.current
    if (!video) return

    if (!wantClip || !hasFile || !item.Id) {
      video.pause()
      video.removeAttribute('src')
      video.load()
      setShowing(false)
      setPaused(false)
      setHold(false)
      return
    }

    // User-paused freeze: keep the current frame; parent keeps `active` true.
    if (holdRef.current) return

    video.src = moviePreviewUrl(item.Id)
    video.loop = false
    const startMuted = getPreviewMuted()
    video.muted = startMuted
    setAutoplayMuted(false)
    setPaused(false)
    setHold(false)

    const tryPlay = () => {
      if (holdRef.current) return
      if (getPreviewMuted()) {
        video.muted = true
        void video.play().then(
          () => setShowing(true),
          () => setShowing(false),
        )
        return
      }
      video.muted = false
      void video.play().then(
        () => {
          setAutoplayMuted(false)
          setShowing(true)
        },
        () => {
          // Hover is not a user-activation in Chromium; mute then play.
          video.muted = true
          setAutoplayMuted(true)
          void video.play().then(
            () => setShowing(true),
            () => setShowing(false),
          )
        },
      )
    }

    if (video.readyState >= 2) tryPlay()
    else video.addEventListener('loadeddata', tryPlay, { once: true })

    return () => {
      video.removeEventListener('loadeddata', tryPlay)
      if (!holdRef.current) video.pause()
    }
  }, [wantClip, hasFile, item.Id])

  useEffect(() => {
    const video = videoRef.current
    if (!video || !showing) return
    if (preferredMuted) {
      video.muted = true
      setAutoplayMuted(false)
      return
    }
    if (!autoplayMuted) video.muted = false
  }, [preferredMuted, autoplayMuted, showing])

  const finish = () => {
    const video = videoRef.current
    video?.pause()
    setShowing(false)
    setPaused(false)
    setHold(false)
  }

  const togglePause = (event: MouseEvent) => {
    event.preventDefault()
    event.stopPropagation()
    const video = videoRef.current
    if (!video || !showing) return
    if (video.paused) {
      void video.play()
      setPaused(false)
      setHold(false)
    } else {
      video.pause()
      setPaused(true)
      setHold(true)
    }
  }

  const toggleMute = (event: MouseEvent) => {
    event.preventDefault()
    event.stopPropagation()
    const video = videoRef.current
    if (!video || !showing) return
    const nextMuted = !muted
    setPreviewMuted(nextMuted)
    setAutoplayMuted(false)
    video.muted = nextMuted
    // Don't resume a user-paused preview just because they unmuted.
    if (!nextMuted && video.paused && !holdRef.current) void video.play()
  }

  return (
    <>
      {children}
      {wantClip && hasFile ? (
        <video
          ref={videoRef}
          className={`pointer-events-none absolute inset-0 h-full w-full transition-opacity duration-500 ${videoClassName} ${
            showing ? 'opacity-100' : 'opacity-0'
          }`}
          playsInline
          preload="auto"
          onEnded={finish}
          onPlay={() => {
            setPaused(false)
            setHold(false)
          }}
          onPause={() => {
            if (videoRef.current && !videoRef.current.ended) setPaused(true)
          }}
        />
      ) : null}
      {showing ? (
        <div className={`absolute z-30 flex gap-1.5 ${controlsClassName}`}>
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
    </>
  )
}
