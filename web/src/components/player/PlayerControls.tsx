import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react'
import { useDropdown } from '../../hooks/useDropdown'
import {
  formatPlayerTime,
  getTrickplayFrame,
  type StreamTrack,
  type TrickplaySheet,
} from '../../lib/playback'
import type { WatchMember } from '../../lib/watchTogether'
import {
  ArrowLeftIcon,
  Back10Icon,
  CheckIcon,
  ExitFullscreenIcon,
  Forward10Icon,
  FullscreenIcon,
  NextIcon,
  PauseIcon,
  PlayIcon,
  SubtitlesIcon,
  VolumeIcon,
  WatchTogetherIcon,
} from '../icons'

export type PlayerPrompt = {
  label: string
  onSelect: () => void
}

export type WatchTogetherControls = {
  active: boolean
  roomCode: string | null
  connected: boolean
  members: WatchMember[]
  error: string | null
  busy: boolean
  onStart: () => void
  onCopy: () => Promise<boolean>
  onLeave: () => void
}

type PlayerControlsProps = {
  /** Bars fade out while this is false; the prompt button stays. */
  visible: boolean
  title: string
  /** Second line under the title, e.g. "S1:E3 · Episode name". */
  subtitle?: string | null
  playing: boolean
  currentTime: number
  duration: number
  /** How far the video has loaded, in seconds. */
  bufferedEnd: number
  volume: number
  muted: boolean
  fullscreen: boolean
  audioTracks: StreamTrack[]
  subtitleTracks: StreamTrack[]
  audioIndex: number
  subtitleIndex: number
  /** Small print in the tracks menu, e.g. how Jellyfin is delivering the stream. */
  streamInfo?: string | null
  trickplay?: TrickplaySheet | null
  /** Contextual button such as "Skip Intro" or "Next Episode". */
  prompt?: PlayerPrompt | null
  watchTogether?: WatchTogetherControls | null
  onBack: () => void
  onTogglePlay: () => void
  onSeek: (seconds: number) => void
  onSeekBy: (delta: number) => void
  onVolumeChange: (volume: number) => void
  onToggleMute: () => void
  onSelectAudio: (index: number) => void
  onSelectSubtitle: (index: number) => void
  onNextEpisode?: () => void
  onToggleFullscreen: () => void
  /** Lets the player keep the bars up while a menu is open. */
  onMenuOpenChange?: (open: boolean) => void
}

const gutter =
  'pl-[max(clamp(1rem,3vw,3rem),env(safe-area-inset-left))] pr-[max(clamp(1rem,3vw,3rem),env(safe-area-inset-right))]'

/**
 * Presentational player chrome: top bar (back + title), scrub bar and the
 * bottom button row. Holds no playback state of its own.
 */
export function PlayerControls({
  visible,
  title,
  subtitle,
  playing,
  currentTime,
  duration,
  bufferedEnd,
  volume,
  muted,
  fullscreen,
  audioTracks,
  subtitleTracks,
  audioIndex,
  subtitleIndex,
  streamInfo,
  trickplay,
  prompt,
  watchTogether,
  onBack,
  onTogglePlay,
  onSeek,
  onSeekBy,
  onVolumeChange,
  onToggleMute,
  onSelectAudio,
  onSelectSubtitle,
  onNextEpisode,
  onToggleFullscreen,
  onMenuOpenChange,
}: PlayerControlsProps) {
  const fade = `transition-opacity duration-300 ${
    visible ? 'opacity-100' : 'pointer-events-none opacity-0'
  }`
  const level = muted || volume === 0 ? 'muted' : volume < 0.5 ? 'low' : 'high'
  const hasTracks = audioTracks.length > 1 || subtitleTracks.length > 1

  return (
    <>
      {/* Scrims keep white controls readable over bright scenes. */}
      <div
        aria-hidden
        className={`pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,0.75)_0%,transparent_22%,transparent_64%,rgba(0,0,0,0.85)_100%)] transition-opacity duration-300 ${
          visible ? 'opacity-100' : 'opacity-0'
        }`}
      />

      <div
        className={`absolute inset-x-0 top-0 z-10 flex items-center gap-3 pt-[max(1rem,env(safe-area-inset-top))] ${gutter} ${fade}`}
      >
        <ControlButton label="Back" onClick={onBack}>
          <ArrowLeftIcon />
        </ControlButton>
        <div className="min-w-0">
          <p className="m-0 truncate text-base font-semibold text-white sm:text-xl">{title}</p>
          {subtitle ? (
            <p className="m-0 truncate text-sm text-white/80">{subtitle}</p>
          ) : null}
        </div>
      </div>

      {prompt ? (
        <button
          type="button"
          onClick={prompt.onSelect}
          className={`absolute bottom-[calc(7.5rem+env(safe-area-inset-bottom))] right-[max(clamp(1rem,3vw,3rem),env(safe-area-inset-right))] z-20 inline-flex h-11 items-center gap-2 rounded-[4px] border border-white/70 bg-black/70 px-5 text-base font-semibold text-white transition-colors duration-200 hover:bg-white hover:text-black`}
        >
          {prompt.label}
          <NextIcon className="text-[1.1em]" />
        </button>
      ) : null}

      <div
        className={`absolute inset-x-0 bottom-0 z-10 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-8 ${gutter} ${fade}`}
      >
        <ScrubBar
          currentTime={currentTime}
          duration={duration}
          bufferedEnd={bufferedEnd}
          trickplay={trickplay}
          onSeek={onSeek}
        />

        <div className="mt-1 flex items-center gap-1 sm:gap-2">
          <ControlButton label={playing ? 'Pause' : 'Play'} onClick={onTogglePlay}>
            {playing ? <PauseIcon /> : <PlayIcon />}
          </ControlButton>
          <ControlButton label="Back 10 seconds" onClick={() => onSeekBy(-10)}>
            <Back10Icon />
          </ControlButton>
          <ControlButton label="Forward 10 seconds" onClick={() => onSeekBy(10)}>
            <Forward10Icon />
          </ControlButton>

          <div className="group/volume flex items-center">
            <ControlButton label={level === 'muted' ? 'Unmute' : 'Mute'} onClick={onToggleMute}>
              <VolumeIcon level={level} />
            </ControlButton>
            <input
              type="range"
              aria-label="Volume"
              min={0}
              max={1}
              step={0.05}
              value={muted ? 0 : volume}
              onChange={(event) => onVolumeChange(Number(event.target.value))}
              className="h-6 w-0 cursor-pointer opacity-0 accent-[var(--brand)] transition-[width,opacity,margin] duration-200 focus-visible:mx-2 focus-visible:w-24 focus-visible:opacity-100 group-hover/volume:mx-2 group-hover/volume:w-24 group-hover/volume:opacity-100 max-sm:hidden"
            />
          </div>

          <p className="m-0 ml-1 whitespace-nowrap text-sm tabular-nums text-white sm:ml-2">
            {formatPlayerTime(currentTime)}
            <span className="text-white/70"> / {formatPlayerTime(duration)}</span>
          </p>

          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            {onNextEpisode ? (
              <ControlButton label="Next episode" onClick={onNextEpisode}>
                <NextIcon />
              </ControlButton>
            ) : null}
            {watchTogether ? (
              <WatchTogetherMenu {...watchTogether} onOpenChange={onMenuOpenChange} />
            ) : null}
            {hasTracks ? (
              <TracksMenu
                audioTracks={audioTracks}
                subtitleTracks={subtitleTracks}
                audioIndex={audioIndex}
                subtitleIndex={subtitleIndex}
                streamInfo={streamInfo}
                onSelectAudio={onSelectAudio}
                onSelectSubtitle={onSelectSubtitle}
                onOpenChange={onMenuOpenChange}
              />
            ) : null}
            <ControlButton
              label={fullscreen ? 'Exit full screen' : 'Full screen'}
              onClick={onToggleFullscreen}
            >
              {fullscreen ? <ExitFullscreenIcon /> : <FullscreenIcon />}
            </ControlButton>
          </div>
        </div>
      </div>
    </>
  )
}

const controlButton =
  'flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-0 bg-transparent text-[1.6rem] text-white transition-transform duration-200 hover:scale-115 sm:h-12 sm:w-12 sm:text-[1.9rem]'

function ControlButton({
  label,
  onClick,
  children,
}: {
  label: string
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={controlButton}
    >
      {children}
    </button>
  )
}

type ScrubBarProps = {
  currentTime: number
  duration: number
  bufferedEnd: number
  trickplay?: TrickplaySheet | null
  onSeek: (seconds: number) => void
}

/** Width of the hover preview thumbnail, in CSS pixels. */
const PREVIEW_WIDTH = 208

/** Seek slider with buffered/watched portions and a hover preview. */
function ScrubBar({ currentTime, duration, bufferedEnd, trickplay, onSeek }: ScrubBarProps) {
  const trackRef = useRef<HTMLDivElement>(null)
  // Pointer position over the bar: fraction of its width, plus the bar's width in px.
  const [hover, setHover] = useState<{ fraction: number; trackWidth: number } | null>(null)
  const [dragFraction, setDragFraction] = useState<number | null>(null)

  const seekable = Number.isFinite(duration) && duration > 0
  const fractionOf = (seconds: number) =>
    seekable ? Math.min(Math.max(seconds / duration, 0), 1) : 0

  const playedFraction = dragFraction ?? fractionOf(currentTime)
  const bufferedFraction = fractionOf(bufferedEnd)

  function measure(event: PointerEvent<HTMLDivElement>) {
    const rect = trackRef.current!.getBoundingClientRect()
    const fraction = Math.min(Math.max((event.clientX - rect.left) / rect.width, 0), 1)
    return { fraction, trackWidth: rect.width }
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (!seekable || (event.pointerType === 'mouse' && event.button !== 0)) return
    event.currentTarget.setPointerCapture(event.pointerId)
    const next = measure(event)
    setHover(next)
    setDragFraction(next.fraction)
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    if (!seekable) return
    const next = measure(event)
    setHover(next)
    if (dragFraction != null) setDragFraction(next.fraction)
  }

  function onPointerUp(event: PointerEvent<HTMLDivElement>) {
    if (dragFraction == null) return
    onSeek(measure(event).fraction * duration)
    setDragFraction(null)
    if (event.pointerType !== 'mouse') setHover(null)
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (!seekable) return
    const jumps: Record<string, number> = {
      ArrowLeft: currentTime - 10,
      ArrowRight: currentTime + 10,
      ArrowDown: currentTime - 10,
      ArrowUp: currentTime + 10,
      PageDown: currentTime - 60,
      PageUp: currentTime + 60,
      Home: 0,
      End: duration,
    }
    const target = jumps[event.key]
    if (target == null) return
    event.preventDefault()
    onSeek(Math.min(Math.max(target, 0), duration))
  }

  const hoverTime = hover ? hover.fraction * duration : 0
  const frame = hover && trickplay ? getTrickplayFrame(trickplay, hoverTime) : null
  const previewHeight = trickplay
    ? Math.round((PREVIEW_WIDTH * trickplay.height) / trickplay.width)
    : 0
  const tooltipWidth = frame ? PREVIEW_WIDTH : 64
  // Keep the tooltip fully on screen near either end of the bar.
  const tooltipLeft = hover
    ? Math.min(
        Math.max(hover.fraction * hover.trackWidth, tooltipWidth / 2),
        Math.max(hover.trackWidth - tooltipWidth / 2, tooltipWidth / 2),
      )
    : 0

  return (
    <div
      ref={trackRef}
      role="slider"
      tabIndex={0}
      aria-label="Seek"
      aria-orientation="horizontal"
      aria-valuemin={0}
      aria-valuemax={seekable ? Math.round(duration) : 0}
      aria-valuenow={Math.round(playedFraction * (seekable ? duration : 0))}
      aria-valuetext={`${formatPlayerTime(playedFraction * (seekable ? duration : 0))} of ${formatPlayerTime(duration)}`}
      aria-disabled={!seekable || undefined}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => {
        setDragFraction(null)
        setHover(null)
      }}
      onPointerLeave={() => {
        if (dragFraction == null) setHover(null)
      }}
      onKeyDown={onKeyDown}
      className="group/scrub relative flex h-7 cursor-pointer touch-none items-center rounded-sm"
    >
      <div
        className={`relative w-full rounded-full bg-white/30 transition-[height] duration-200 group-hover/scrub:h-1.5 group-focus-visible/scrub:h-1.5 ${
          dragFraction != null ? 'h-1.5' : 'h-1'
        }`}
      >
        <div
          className="absolute inset-y-0 left-0 rounded-full bg-white/45"
          style={{ width: `${bufferedFraction * 100}%` }}
        />
        <div
          className="absolute inset-y-0 left-0 rounded-full bg-[var(--brand)]"
          style={{ width: `${playedFraction * 100}%` }}
        />
      </div>
      <div
        className={`absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--brand)] shadow-[0_0_0_2px_rgba(0,0,0,0.35)] transition-transform duration-200 group-hover/scrub:scale-100 group-focus-visible/scrub:scale-100 ${
          dragFraction != null ? 'scale-100' : 'scale-0'
        }`}
        style={{ left: `${playedFraction * 100}%` }}
      />

      {hover ? (
        <div
          aria-hidden
          className="pointer-events-none absolute bottom-full mb-2 flex -translate-x-1/2 flex-col items-center"
          style={{ left: tooltipLeft }}
        >
          {frame && trickplay ? (
            <div
              className="mb-1.5 overflow-hidden rounded-[4px] bg-black ring-2 ring-white/85"
              style={{
                width: PREVIEW_WIDTH,
                height: previewHeight,
                backgroundImage: `url("${frame.url}")`,
                backgroundSize: `${trickplay.columns * PREVIEW_WIDTH}px ${trickplay.rows * previewHeight}px`,
                backgroundPosition: `-${frame.column * PREVIEW_WIDTH}px -${frame.row * previewHeight}px`,
              }}
            />
          ) : null}
          <span className="rounded-sm bg-black/85 px-2 py-0.5 text-sm font-semibold tabular-nums text-white">
            {formatPlayerTime(hoverTime)}
          </span>
        </div>
      ) : null}
    </div>
  )
}

type TracksMenuProps = {
  audioTracks: StreamTrack[]
  subtitleTracks: StreamTrack[]
  audioIndex: number
  subtitleIndex: number
  streamInfo?: string | null
  onSelectAudio: (index: number) => void
  onSelectSubtitle: (index: number) => void
  onOpenChange?: (open: boolean) => void
}

/** Audio and subtitle picker that opens above its button. */
function TracksMenu({
  audioTracks,
  subtitleTracks,
  audioIndex,
  subtitleIndex,
  streamInfo,
  onSelectAudio,
  onSelectSubtitle,
  onOpenChange,
}: TracksMenuProps) {
  const { open, setOpen, rootRef, onBlur } = useDropdown()

  useEffect(() => {
    onOpenChange?.(open)
  }, [onOpenChange, open])

  return (
    <div ref={rootRef} onBlur={onBlur} className="relative">
      <button
        type="button"
        data-dropdown-trigger
        aria-label="Audio and subtitles"
        title="Audio and subtitles"
        aria-haspopup="true"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className={controlButton}
      >
        <SubtitlesIcon />
      </button>

      {open ? (
        <div
          tabIndex={-1}
          className="absolute bottom-full right-0 z-30 mb-3 flex max-h-[min(24rem,60svh)] w-[min(30rem,calc(100vw-2rem))] gap-2 overflow-y-auto rounded-md bg-[rgba(24,24,24,0.97)] p-4 shadow-[0_8px_30px_rgba(0,0,0,0.7)] outline-none ring-1 ring-white/15 max-sm:flex-col"
        >
          <TrackList
            heading="Audio"
            tracks={audioTracks}
            selected={audioIndex}
            onSelect={(index) => {
              onSelectAudio(index)
              setOpen(false)
            }}
          />
          <TrackList
            heading="Subtitles"
            tracks={subtitleTracks}
            selected={subtitleIndex}
            onSelect={(index) => {
              onSelectSubtitle(index)
              setOpen(false)
            }}
            footer={streamInfo}
          />
        </div>
      ) : null}
    </div>
  )
}

const menuPanel =
  'absolute bottom-full right-0 z-30 mb-3 rounded-md bg-[rgba(24,24,24,0.97)] p-4 shadow-[0_8px_30px_rgba(0,0,0,0.7)] outline-none ring-1 ring-white/15'

const menuAction =
  'inline-flex h-9 items-center justify-center rounded-[4px] px-3 text-sm font-semibold transition-colors duration-200'

/** Start, share or leave a watch-together room; opens above its button. */
function WatchTogetherMenu({
  active,
  roomCode,
  connected,
  members,
  error,
  busy,
  onStart,
  onCopy,
  onLeave,
  onOpenChange,
}: WatchTogetherControls & { onOpenChange?: (open: boolean) => void }) {
  const { open, setOpen, rootRef, onBlur } = useDropdown()
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    onOpenChange?.(open)
  }, [onOpenChange, open])

  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(false), 1600)
    return () => window.clearTimeout(timer)
  }, [copied])

  return (
    <div ref={rootRef} onBlur={onBlur} className="relative">
      <button
        type="button"
        data-dropdown-trigger
        aria-label="Watch together"
        title="Watch together"
        aria-haspopup="true"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className={`${controlButton} relative`}
      >
        <WatchTogetherIcon />
        {active ? (
          <span
            aria-hidden
            className={`absolute right-1.5 top-1.5 h-2 w-2 rounded-full ring-2 ring-black/60 ${
              connected ? 'bg-[var(--brand)]' : 'bg-white/60'
            }`}
          />
        ) : null}
      </button>

      {open ? (
        <div tabIndex={-1} className={`${menuPanel} w-[min(20rem,calc(100vw-2rem))]`}>
          <p className="m-0 mb-1 text-base font-bold text-white">Watch together</p>
          {active ? (
            <>
              <p className="m-0 text-sm text-[var(--muted)]">
                Room <span className="font-semibold tracking-wider text-white">{roomCode}</span>
                {' · '}
                {connected ? 'connected' : 'connecting…'}
              </p>
              {members.length > 0 ? (
                <ul className="m-0 mt-3 list-none p-0 text-sm text-white" aria-label="In this room">
                  {members.map((member) => (
                    <li key={member.userId} className="truncate py-0.5">
                      {member.userName}
                    </li>
                  ))}
                </ul>
              ) : null}
              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    void onCopy().then((ok) => setCopied(ok))
                  }}
                  className={`${menuAction} border-0 bg-white text-black hover:bg-white/80`}
                >
                  {copied ? 'Copied' : 'Copy link'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onLeave()
                    setOpen(false)
                  }}
                  className={`${menuAction} border border-white/40 bg-transparent text-white hover:border-white`}
                >
                  Leave
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="m-0 text-sm text-[var(--muted)]">
                Share a link so you both play, pause and seek in sync.
              </p>
              <button
                type="button"
                disabled={busy}
                onClick={onStart}
                className={`${menuAction} mt-4 border-0 bg-white text-black hover:bg-white/80 disabled:opacity-60`}
              >
                {busy ? 'Starting…' : 'Start and copy link'}
              </button>
            </>
          )}
          {error ? (
            <p role="alert" className="m-0 mt-3 text-xs text-[var(--danger)]">
              {error}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

function TrackList({
  heading,
  tracks,
  selected,
  onSelect,
  footer,
}: {
  heading: string
  tracks: StreamTrack[]
  selected: number
  onSelect: (index: number) => void
  footer?: string | null
}) {
  if (tracks.length === 0) return null

  return (
    <div className="min-w-0 flex-1">
      <p className="m-0 mb-1 px-2 text-base font-bold text-white">{heading}</p>
      <ul className="m-0 list-none p-0" aria-label={heading}>
        {tracks.map((track) => {
          const active = track.index === selected
          return (
            <li key={track.index}>
              <button
                type="button"
                aria-pressed={active}
                onClick={() => onSelect(track.index)}
                className={`flex min-h-10 w-full items-center gap-2 rounded-[4px] border-0 bg-transparent px-2 py-1.5 text-left text-sm transition-colors duration-200 hover:bg-white/10 focus-visible:outline-offset-[-2px] ${
                  active ? 'font-semibold text-white' : 'text-[var(--muted)] hover:text-white'
                }`}
              >
                <span className="flex w-4 shrink-0 justify-center text-base">
                  {active ? <CheckIcon strokeWidth={3} /> : null}
                </span>
                <span className="min-w-0 break-words">{track.label}</span>
              </button>
            </li>
          )
        })}
      </ul>
      {footer ? <p className="m-0 mt-3 px-2 text-xs text-[var(--muted)]">{footer}</p> : null}
    </div>
  )
}
