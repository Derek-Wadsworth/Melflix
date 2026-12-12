import Hls from 'hls.js'
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react'
import {
  findSubtitleStream,
  formatPlayerTime,
  getOverlaySubtitleTracks,
  isImageSubtitleStream,
  reportPlaybackProgress,
  reportPlaybackStart,
  reportPlaybackStopped,
  resolvePlayback,
  secondsToTicks,
  ticksToSeconds,
  type ResolvedPlayback,
  type StreamTrack,
} from '../../lib/playback'
import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto'
import { getItemTitle } from '../../lib/library'

type VideoPlayerProps = {
  userId: string
  item: BaseItemDto
  nextEpisode?: BaseItemDto | null
  onNextEpisode?: () => void
  onBack: () => void
}

export function VideoPlayer({
  userId,
  item,
  nextEpisode,
  onNextEpisode,
  onBack,
}: VideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const hlsRef = useRef<Hls | null>(null)
  const playbackRef = useRef<ResolvedPlayback | null>(null)
  const lastReportRef = useRef(0)
  const startedRef = useRef(false)
  const hideTimerRef = useRef<number | null>(null)

  const [playback, setPlayback] = useState<ResolvedPlayback | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [playing, setPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [volume, setVolume] = useState(1)
  const [muted, setMuted] = useState(false)
  const [controlsVisible, setControlsVisible] = useState(true)
  const [audioIndex, setAudioIndex] = useState<number | null>(null)
  const [subtitleIndex, setSubtitleIndex] = useState<number | null>(null)

  const itemId = item.Id!
  const title = getItemTitle(item)

  const clearHideTimer = () => {
    if (hideTimerRef.current != null) {
      window.clearTimeout(hideTimerRef.current)
      hideTimerRef.current = null
    }
  }

  const bumpControls = useCallback(() => {
    setControlsVisible(true)
    clearHideTimer()
    hideTimerRef.current = window.setTimeout(() => {
      if (!videoRef.current?.paused) setControlsVisible(false)
    }, 2800)
  }, [])

  const destroyHls = () => {
    if (hlsRef.current) {
      hlsRef.current.destroy()
      hlsRef.current = null
    }
  }

  const suppressHlsSubtitles = () => {
    const hls = hlsRef.current
    if (!hls) return
    hls.subtitleDisplay = false
    hls.subtitleTrack = -1
  }

  /** Show/hide overlay VTT without touching the video stream. */
  const applyOverlaySubtitles = (resolved: ResolvedPlayback, selectedIndex: number) => {
    const video = videoRef.current
    if (!video || !resolved.mediaSource.Id) return

    suppressHlsSubtitles()
    video.querySelectorAll('track[data-melflix="1"]').forEach((node) => node.remove())

    // Off: disable every text track and stop.
    if (selectedIndex < 0) {
      const textTracks = video.textTracks
      for (let i = 0; i < textTracks.length; i += 1) {
        textTracks[i].mode = 'disabled'
      }
      return
    }

    const overlays = getOverlaySubtitleTracks(itemId, resolved.mediaSource)
    const selected = overlays.find((track) => track.index === selectedIndex)
    if (!selected) return

    const el = document.createElement('track')
    el.kind = 'subtitles'
    el.label = selected.label
    if (selected.language) el.srclang = selected.language
    el.src = selected.src
    el.default = true
    el.dataset.melflix = '1'
    video.appendChild(el)

    window.setTimeout(() => {
      suppressHlsSubtitles()
      const textTracks = video.textTracks
      for (let i = 0; i < textTracks.length; i += 1) {
        const textTrack = textTracks[i]
        const isOurs =
          textTrack.label === selected.label ||
          (selected.language != null && textTrack.language === selected.language)
        textTrack.mode = isOurs ? 'showing' : 'disabled'
      }
    }, 50)
  }

  const selectSubtitle = (index: number) => {
    const current = playbackRef.current
    const stream = current ? findSubtitleStream(current.mediaSource, index) : undefined
    const needsBurnIn =
      index >= 0 && stream != null && isImageSubtitleStream(stream)
    const leavingBurnIn =
      (current?.subtitleStreamIndex ?? -1) >= 0 &&
      (() => {
        const prev = current
          ? findSubtitleStream(current.mediaSource, current.subtitleStreamIndex)
          : undefined
        return prev != null && isImageSubtitleStream(prev)
      })()

    setSubtitleIndex(index)
    if (!current) return

    // PGS/image subs (and leaving them) require a new Jellyfin stream.
    if (needsBurnIn || leavingBurnIn) {
      void loadPlayback({
        audioStreamIndex: audioIndex ?? current.audioStreamIndex,
        subtitleStreamIndex: index,
      })
      return
    }

    // Text/VTT overlays toggle without interrupting playback.
    current.subtitleStreamIndex = index
    setPlayback({ ...current, subtitleStreamIndex: index })
    applyOverlaySubtitles(current, index)
    bumpControls()
  }

  const attachStream = useCallback(async (resolved: ResolvedPlayback) => {
    const video = videoRef.current
    if (!video) return

    destroyHls()
    video.removeAttribute('src')
    video.load()

    playbackRef.current = resolved
    setPlayback(resolved)
    setAudioIndex(resolved.audioStreamIndex)
    setSubtitleIndex(resolved.subtitleStreamIndex)

    const startSeconds = ticksToSeconds(resolved.startPositionTicks)
    // Browsers sometimes start media muted after autoplay policies / stream swaps.
    video.muted = false
    if (video.volume === 0) video.volume = 1

    const startPlayback = () => {
      suppressHlsSubtitles()
      applyOverlaySubtitles(resolved, -1)
      if (startSeconds > 0) video.currentTime = startSeconds
      void video.play().catch(() => undefined)
    }

    if (resolved.isHls) {
      if (Hls.isSupported()) {
        const hls = new Hls({
          enableWorker: true,
          xhrSetup: (xhr) => {
            // Cookies aren't used; api_key is already on the URL.
            xhr.withCredentials = false
          },
        })
        hlsRef.current = hls
        hls.subtitleDisplay = false
        hls.subtitleTrack = -1
        hls.on(Hls.Events.SUBTITLE_TRACKS_UPDATED, () => {
          suppressHlsSubtitles()
        })
        hls.on(Hls.Events.SUBTITLE_TRACK_SWITCH, () => {
          // Keep Jellyfin/HLS from re-enabling embedded cues; MelFlix owns overlays.
          suppressHlsSubtitles()
        })
        hls.loadSource(resolved.url)
        hls.attachMedia(video)
        hls.on(Hls.Events.MANIFEST_PARSED, () => {
          startPlayback()
        })
        hls.on(Hls.Events.ERROR, (_event, data) => {
          if (data.fatal) {
            setError(
              'Playback failed while streaming (HLS). Check that Jellyfin transcoding is enabled.',
            )
            setLoading(false)
          }
        })
      } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
        video.src = resolved.url
        video.addEventListener('loadedmetadata', startPlayback, { once: true })
      } else {
        throw new Error('This browser cannot play HLS streams.')
      }
    } else {
      video.src = resolved.url
      video.addEventListener('loadedmetadata', startPlayback, { once: true })
    }
  }, [itemId])

  const loadPlayback = useCallback(
    async (
      overrides: { audioStreamIndex?: number; subtitleStreamIndex?: number } = {},
    ) => {
      setLoading(true)
      setError(null)
      startedRef.current = false
      try {
        const nextSubtitle = overrides.subtitleStreamIndex ?? -1
        const resolved = await resolvePlayback(userId, item, {
          audioStreamIndex: overrides.audioStreamIndex,
          subtitleStreamIndex: nextSubtitle,
          // Keep current position when switching audio/burn-in mid-play
          startPositionTicks:
            playbackRef.current && videoRef.current
              ? secondsToTicks(videoRef.current.currentTime)
              : undefined,
        })
        await attachStream(resolved)
        setSubtitleIndex(nextSubtitle)
        // Text overlays only — burn-in is already in the video frames.
        if (nextSubtitle >= 0) {
          const stream = findSubtitleStream(resolved.mediaSource, nextSubtitle)
          if (stream && !isImageSubtitleStream(stream)) {
            applyOverlaySubtitles(resolved, nextSubtitle)
          }
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not start playback.')
        setLoading(false)
      }
    },
    [attachStream, item, userId],
  )

  useEffect(() => {
    void loadPlayback()
    return () => {
      clearHideTimer()
      const current = playbackRef.current
      const video = videoRef.current
      if (current && video && startedRef.current) {
        void reportPlaybackStopped(itemId, current, secondsToTicks(video.currentTime)).catch(
          () => undefined,
        )
      }
      destroyHls()
    }
    // Intentionally only on item change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemId])

  const togglePlay = useCallback(() => {
    const video = videoRef.current
    if (!video) return
    if (video.paused) void video.play()
    else video.pause()
    bumpControls()
  }, [bumpControls])

  const seekBy = useCallback(
    (delta: number) => {
      const video = videoRef.current
      if (!video || !Number.isFinite(video.duration)) return
      video.currentTime = Math.min(Math.max(0, video.currentTime + delta), video.duration)
      bumpControls()
    },
    [bumpControls],
  )

  const toggleFullscreen = useCallback(() => {
    const node = containerRef.current
    if (!node) return
    if (document.fullscreenElement) void document.exitFullscreen()
    else void node.requestFullscreen()
    bumpControls()
  }, [bumpControls])

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement) {
        return
      }
      switch (event.key.toLowerCase()) {
        case ' ':
        case 'k':
          event.preventDefault()
          togglePlay()
          break
        case 'arrowleft':
          event.preventDefault()
          seekBy(-10)
          break
        case 'arrowright':
          event.preventDefault()
          seekBy(10)
          break
        case 'arrowup':
          event.preventDefault()
          setVolume((value) => {
            const next = Math.min(1, value + 0.05)
            if (videoRef.current) videoRef.current.volume = next
            return next
          })
          bumpControls()
          break
        case 'arrowdown':
          event.preventDefault()
          setVolume((value) => {
            const next = Math.max(0, value - 0.05)
            if (videoRef.current) videoRef.current.volume = next
            return next
          })
          bumpControls()
          break
        case 'm':
          event.preventDefault()
          setMuted((value) => {
            const next = !value
            if (videoRef.current) videoRef.current.muted = next
            return next
          })
          bumpControls()
          break
        case 'f':
          event.preventDefault()
          toggleFullscreen()
          break
        case 'escape':
          if (!document.fullscreenElement) onBack()
          break
        default:
          break
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [bumpControls, onBack, seekBy, toggleFullscreen, togglePlay])

  async function maybeReportProgress(force = false) {
    const video = videoRef.current
    const current = playbackRef.current
    if (!video || !current || !startedRef.current) return
    const now = Date.now()
    if (!force && now - lastReportRef.current < 10_000) return
    lastReportRef.current = now
    try {
      await reportPlaybackProgress(
        itemId,
        current,
        secondsToTicks(video.currentTime),
        video.paused,
      )
    } catch {
      // Non-fatal: keep watching even if progress sync fails.
    }
  }

  return (
    <div
      ref={containerRef}
      className="relative flex h-svh w-full flex-col bg-black text-[var(--text)]"
      onMouseMove={bumpControls}
      onClick={bumpControls}
    >
      <video
        ref={videoRef}
        className="h-full w-full bg-black object-contain"
        playsInline
        preload="auto"
        onClick={(event) => {
          event.stopPropagation()
          togglePlay()
        }}
        onPlay={() => {
          setPlaying(true)
          setLoading(false)
          const current = playbackRef.current
          if (current && !startedRef.current) {
            startedRef.current = true
            void reportPlaybackStart(itemId, current).catch(() => undefined)
          }
          bumpControls()
        }}
        onPause={() => {
          setPlaying(false)
          void maybeReportProgress(true)
          setControlsVisible(true)
          clearHideTimer()
        }}
        onWaiting={() => setLoading(true)}
        onPlaying={() => setLoading(false)}
        onTimeUpdate={(event) => {
          setCurrentTime(event.currentTarget.currentTime)
          void maybeReportProgress()
        }}
        onDurationChange={(event) => setDuration(event.currentTarget.duration || 0)}
        onVolumeChange={(event) => {
          setVolume(event.currentTarget.volume)
          setMuted(event.currentTarget.muted)
        }}
        onEnded={() => {
          void maybeReportProgress(true)
          if (nextEpisode && onNextEpisode) onNextEpisode()
        }}
        onError={() => {
          setLoading(false)
          setError('The browser could not decode this stream. Jellyfin may need to transcode it.')
        }}
      />

      {loading && !error ? (
        <div
          className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black"
          aria-busy="true"
          aria-label="Loading"
        >
          <div
            className="h-10 w-10 animate-spin rounded-full border-[3px] border-[var(--muted)] border-t-[var(--text-strong)]"
            role="presentation"
          />
        </div>
      ) : null}

      {error ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-black/80 px-6 text-center">
          <p className="max-w-md text-[var(--danger)]">{error}</p>
          <button
            type="button"
            onClick={() => void loadPlayback({
              audioStreamIndex: audioIndex ?? undefined,
            })}
            className="rounded-md bg-[var(--brand)] px-4 py-2 text-sm font-medium text-[var(--brand-ink)]"
          >
            Retry
          </button>
          <button type="button" onClick={onBack} className="text-sm text-[var(--muted)]">
            Back
          </button>
        </div>
      ) : null}

      <div
        className={`pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,0.7)_0%,transparent_28%,transparent_62%,rgba(0,0,0,0.82)_100%)] transition-opacity duration-300 ${
          controlsVisible || !playing ? 'opacity-100' : 'opacity-0'
        }`}
      />

      <div
        className={`absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-4 px-4 pt-[max(1rem,env(safe-area-inset-top))] transition-opacity duration-300 sm:px-6 ${
          controlsVisible || !playing ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        <button
          type="button"
          onClick={onBack}
          className="min-h-11 rounded-md border border-white/20 bg-black/40 px-4 py-2 text-sm backdrop-blur-sm transition hover:border-[var(--brand)]"
        >
          ← Back
        </button>
        <div className="min-w-0 text-right">
          <p className="truncate font-[family-name:var(--font-display)] text-lg text-white sm:text-xl">
            {title}
          </p>
          {playback ? (
            <p className="text-xs text-white/60">
              {playback.method}
              {playback.isHls ? ' · HLS' : ' · Direct'}
            </p>
          ) : null}
        </div>
      </div>

      <div
        className={`absolute inset-x-0 bottom-0 z-10 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-10 transition-opacity duration-300 sm:px-6 ${
          controlsVisible || !playing ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
        onKeyDown={(event: ReactKeyboardEvent) => event.stopPropagation()}
      >
        <input
          type="range"
          min={0}
          max={duration || 0}
          step={0.1}
          value={Number.isFinite(currentTime) ? currentTime : 0}
          onChange={(event) => {
            const next = Number(event.target.value)
            if (videoRef.current) videoRef.current.currentTime = next
            setCurrentTime(next)
            bumpControls()
          }}
          className="mb-3 h-8 w-full accent-[var(--brand)]"
          aria-label="Seek"
        />

        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={togglePlay}
            className="min-h-11 min-w-16 rounded-md bg-[var(--brand)] px-4 py-2 text-sm font-medium text-[var(--brand-ink)]"
          >
            {playing ? 'Pause' : 'Play'}
          </button>

          <span className="text-sm text-white/80 tabular-nums">
            {formatPlayerTime(currentTime)} / {formatPlayerTime(duration)}
          </span>

          <label className="ml-auto hidden items-center gap-2 text-sm text-white/80 sm:flex">
            Vol
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={muted ? 0 : volume}
              onChange={(event) => {
                const next = Number(event.target.value)
                setVolume(next)
                setMuted(next === 0)
                if (videoRef.current) {
                  videoRef.current.volume = next
                  videoRef.current.muted = next === 0
                }
                bumpControls()
              }}
              className="w-24 accent-[var(--brand)]"
            />
          </label>

          <TrackSelect
            label="Audio"
            value={audioIndex ?? playback?.audioStreamIndex ?? 0}
            tracks={playback?.audioTracks ?? []}
            onChange={(index) => {
              setAudioIndex(index)
              void loadPlayback({ audioStreamIndex: index })
            }}
          />

          <TrackSelect
            label="Subs"
            value={subtitleIndex ?? playback?.subtitleStreamIndex ?? -1}
            tracks={playback?.subtitleTracks ?? []}
            onChange={(index) => {
              selectSubtitle(index)
            }}
          />

          {nextEpisode && onNextEpisode ? (
            <button
              type="button"
              onClick={onNextEpisode}
              className="min-h-11 rounded-md border border-white/20 bg-black/40 px-3 py-2 text-sm transition hover:border-[var(--brand)]"
            >
              Next episode
            </button>
          ) : null}

          <button
            type="button"
            onClick={toggleFullscreen}
            className="min-h-11 rounded-md border border-white/20 bg-black/40 px-3 py-2 text-sm transition hover:border-[var(--brand)]"
          >
            Fullscreen
          </button>
        </div>
      </div>
    </div>
  )
}

function TrackSelect({
  label,
  value,
  tracks,
  onChange,
}: {
  label: string
  value: number
  tracks: StreamTrack[]
  onChange: (index: number) => void
}) {
  if (tracks.length === 0) return null
  return (
    <label className="flex min-h-11 items-center gap-2 text-sm text-white/80">
      {label}
      <select
        value={value}
        onChange={(event: ChangeEvent<HTMLSelectElement>) => onChange(Number(event.target.value))}
        className="max-w-36 min-h-11 rounded-md border border-white/20 bg-black/50 px-2 py-2 text-sm text-white sm:max-w-40"
      >
        {tracks.map((track) => (
          <option key={`${label}-${track.index}`} value={track.index}>
            {track.label}
          </option>
        ))}
      </select>
    </label>
  )
}
