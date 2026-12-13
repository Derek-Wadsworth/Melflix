import Hls from 'hls.js'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind'
import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto'
import {
  fetchSkipSegments,
  findSubtitleStream,
  getOverlaySubtitleTracks,
  getTrickplaySheet,
  isImageSubtitleStream,
  reportPlaybackProgress,
  reportPlaybackStart,
  reportPlaybackStopped,
  resolvePlayback,
  secondsToTicks,
  ticksToSeconds,
  type PlayMethodKind,
  type ResolvedPlayback,
} from '../../lib/playback'
import type { RemotePlaybackEvent, WatchTogetherApi } from '../../hooks/useWatchTogether'
import { primaryButton, translucentButton } from '../../lib/styles'
import { PlayerControls, type PlayerPrompt } from './PlayerControls'

const STREAM_LABELS: Record<PlayMethodKind, string> = {
  DirectPlay: 'Direct play',
  DirectStream: 'Direct stream',
  Transcode: 'Transcoding',
}

/** Controls fade out this long after the last mouse movement or key press. */
const CONTROLS_HIDE_MS = 3000

type VideoPlayerProps = {
  userId: string
  item: BaseItemDto
  nextEpisode?: BaseItemDto | null
  onNextEpisode?: () => void
  onBack: () => void
  /** Optional watch-together session from WatchPage. */
  watchTogether?: WatchTogetherApi
}

export function VideoPlayer({
  userId,
  item,
  nextEpisode,
  onNextEpisode,
  onBack,
  watchTogether,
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
  const [bufferedEnd, setBufferedEnd] = useState(0)
  const [fullscreen, setFullscreen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const menuOpenRef = useRef(false)
  /** True while applying a remote watch-together event (do not re-broadcast). */
  const applyingRemoteRef = useRef(false)
  const authorityRef = useRef<{
    positionSec: number
    playing: boolean
    updatedAt: number
  } | null>(null)

  const itemId = item.Id!
  const isEpisode = item.Type === BaseItemKind.Episode
  const title = (isEpisode ? item.SeriesName : item.Name) ?? item.Name ?? 'Untitled'
  const subtitle = isEpisode
    ? [
        item.ParentIndexNumber != null && item.IndexNumber != null
          ? `S${item.ParentIndexNumber}:E${item.IndexNumber}`
          : null,
        item.Name,
      ]
        .filter(Boolean)
        .join(' · ')
    : null

  // Intro/credits markers are optional extras: never block or retry playback over them.
  const segmentsQuery = useQuery({
    queryKey: ['playback', 'segments', itemId],
    queryFn: () => fetchSkipSegments(itemId),
    staleTime: Infinity,
    retry: false,
  })

  const mediaSourceId = playback?.mediaSourceId
  const trickplay = useMemo(() => getTrickplaySheet(item, mediaSourceId), [item, mediaSourceId])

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
    }, CONTROLS_HIDE_MS)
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

  const markAuthority = useCallback((positionSec: number, playing: boolean) => {
    authorityRef.current = {
      positionSec,
      playing,
      updatedAt: Date.now(),
    }
  }, [])

  const togglePlay = useCallback(() => {
    const video = videoRef.current
    if (!video) return
    const wasPaused = video.paused
    if (wasPaused) void video.play()
    else video.pause()
    // publish the intended next state (play() is async; video.paused is stale)
    if (watchTogether?.active && !applyingRemoteRef.current) {
      const position = video.currentTime
      markAuthority(position, wasPaused)
      if (wasPaused) watchTogether.publishPlay(position)
      else watchTogether.publishPause(position)
    }
    bumpControls()
  }, [bumpControls, markAuthority, watchTogether])

  const seekBy = useCallback(
    (delta: number) => {
      const video = videoRef.current
      if (!video || !Number.isFinite(video.duration)) return
      const next = Math.min(Math.max(0, video.currentTime + delta), video.duration)
      video.currentTime = next
      if (watchTogether?.active && !applyingRemoteRef.current) {
        markAuthority(next, !video.paused)
        watchTogether.publishSeek(next, !video.paused)
      }
      bumpControls()
    },
    [bumpControls, markAuthority, watchTogether],
  )

  const toggleFullscreen = useCallback(() => {
    const node = containerRef.current
    if (!node) return
    if (document.fullscreenElement) void document.exitFullscreen()
    else void node.requestFullscreen()
    bumpControls()
  }, [bumpControls])

  const seekTo = useCallback(
    (seconds: number) => {
      const video = videoRef.current
      if (!video || !Number.isFinite(video.duration)) return
      const next = Math.min(Math.max(0, seconds), video.duration)
      video.currentTime = next
      setCurrentTime(next)
      if (watchTogether?.active && !applyingRemoteRef.current) {
        markAuthority(next, !video.paused)
        watchTogether.publishSeek(next, !video.paused)
      }
      bumpControls()
    },
    [bumpControls, markAuthority, watchTogether],
  )

  // Apply remote play/pause/seek from the watch-together room.
  useEffect(() => {
    if (!watchTogether) return

    const applyRemote = (event: RemotePlaybackEvent) => {
      const video = videoRef.current
      if (!video) return

      authorityRef.current = {
        positionSec: event.positionSec,
        playing: event.playing,
        updatedAt: event.updatedAt,
      }

      applyingRemoteRef.current = true
      const target = Math.min(
        Math.max(0, event.positionSec),
        Number.isFinite(video.duration) && video.duration > 0 ? video.duration : event.positionSec,
      )
      if (Math.abs(video.currentTime - target) > 0.35) {
        video.currentTime = target
        setCurrentTime(target)
      }
      if (event.playing && video.paused) void video.play().catch(() => undefined)
      if (!event.playing && !video.paused) video.pause()
      bumpControls()
      window.setTimeout(() => {
        applyingRemoteRef.current = false
      }, 0)
    }

    watchTogether.setRemoteHandler(applyRemote)
    return () => watchTogether.setRemoteHandler(null)
  }, [bumpControls, watchTogether])

  /** Soft-seek when local clock drifts from last authoritative room position. */
  const maybeCorrectDrift = useCallback(
    (video: HTMLVideoElement) => {
      if (!watchTogether?.active || applyingRemoteRef.current) return
      const authority = authorityRef.current
      if (!authority?.playing || video.paused) return
      const elapsed = (Date.now() - authority.updatedAt) / 1000
      const expected = authority.positionSec + elapsed
      const drift = Math.abs(video.currentTime - expected)
      if (drift <= watchTogether.driftThresholdSec) return
      applyingRemoteRef.current = true
      video.currentTime = Math.min(
        Math.max(0, expected),
        Number.isFinite(video.duration) && video.duration > 0 ? video.duration : expected,
      )
      window.setTimeout(() => {
        applyingRemoteRef.current = false
      }, 0)
    },
    [watchTogether],
  )

  const changeVolume = useCallback(
    (next: number) => {
      const video = videoRef.current
      if (!video) return
      const clamped = Math.min(1, Math.max(0, next))
      video.volume = clamped
      video.muted = clamped === 0
      bumpControls()
    },
    [bumpControls],
  )

  const toggleMute = useCallback(() => {
    const video = videoRef.current
    if (!video) return
    const unmuting = video.muted || video.volume === 0
    video.muted = !unmuting
    if (unmuting && video.volume === 0) video.volume = 0.5
    bumpControls()
  }, [bumpControls])

  const onMenuOpenChange = useCallback((open: boolean) => {
    menuOpenRef.current = open
    setMenuOpen(open)
  }, [])

  useEffect(() => {
    const onChange = () => setFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])

  // Keyboard shortcuts: Space/K play, ←/→ seek, ↑/↓ volume, M mute, F full screen.
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return
      const target = event.target instanceof Element ? event.target : null
      if (target?.closest('select, textarea, input:not([type="range"])')) return
      // Sliders use the arrow keys themselves; buttons already act on Space.
      const onSlider = Boolean(target?.closest('input[type="range"], [role="slider"]'))
      const onButton = Boolean(target?.closest('button, a'))
      const video = videoRef.current

      bumpControls()

      switch (event.key.toLowerCase()) {
        case ' ':
          if (onButton) return
          event.preventDefault()
          togglePlay()
          break
        case 'k':
          event.preventDefault()
          togglePlay()
          break
        case 'arrowleft':
          if (onSlider) return
          event.preventDefault()
          seekBy(-10)
          break
        case 'arrowright':
          if (onSlider) return
          event.preventDefault()
          seekBy(10)
          break
        case 'arrowup':
          if (onSlider) return
          event.preventDefault()
          if (video) changeVolume((video.muted ? 0 : video.volume) + 0.05)
          break
        case 'arrowdown':
          if (onSlider) return
          event.preventDefault()
          if (video) changeVolume((video.muted ? 0 : video.volume) - 0.05)
          break
        case 'm':
          event.preventDefault()
          toggleMute()
          break
        case 'f':
          event.preventDefault()
          toggleFullscreen()
          break
        case 'escape':
          // Escape first closes an open menu, then full screen, then the player.
          if (menuOpenRef.current || document.fullscreenElement) return
          onBack()
          break
        default:
          break
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [bumpControls, changeVolume, onBack, seekBy, toggleFullscreen, toggleMute, togglePlay])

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

  function updateBuffered(video: HTMLVideoElement) {
    const { buffered, currentTime: position } = video
    let end = 0
    for (let i = 0; i < buffered.length; i += 1) {
      if (buffered.start(i) <= position + 0.5 && buffered.end(i) >= position) {
        end = Math.max(end, buffered.end(i))
      }
    }
    setBufferedEnd(end)
  }

  // "Skip Intro" while inside an intro marker; "Next Episode" once the credits start.
  const segments = segmentsQuery.data ?? []
  const intro = segments.find(
    (segment) =>
      segment.type === 'Intro' && currentTime >= segment.start && currentTime < segment.end - 1,
  )
  const outro = segments.find((segment) => segment.type === 'Outro')
  const inCredits =
    duration > 120 && (outro ? currentTime >= outro.start : duration - currentTime <= 30)

  let prompt: PlayerPrompt | null = null
  if (!error && !loading) {
    if (intro) {
      prompt = { label: 'Skip Intro', onSelect: () => seekTo(intro.end) }
    } else if (nextEpisode && onNextEpisode && inCredits) {
      prompt = { label: 'Next Episode', onSelect: onNextEpisode }
    }
  }

  const controlsShown = controlsVisible || !playing || menuOpen
  const streamInfo = playback
    ? `Playback: ${STREAM_LABELS[playback.method]}${playback.isHls ? ' (HLS)' : ''}`
    : null

  return (
    <div
      ref={containerRef}
      className={`relative h-svh w-full overflow-hidden bg-black text-white ${
        controlsShown ? '' : 'cursor-none'
      }`}
      onMouseMove={bumpControls}
      onClick={bumpControls}
      onFocusCapture={bumpControls}
    >
      <video
        ref={videoRef}
        className="h-full w-full bg-black object-contain"
        playsInline
        preload="auto"
        onClick={(event) => {
          // A tap with the controls hidden only brings them back.
          const touch = (event.nativeEvent as PointerEvent).pointerType === 'touch'
          if (touch && !controlsShown) bumpControls()
          else togglePlay()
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
          updateBuffered(event.currentTarget)
          maybeCorrectDrift(event.currentTarget)
          void maybeReportProgress()
        }}
        onProgress={(event) => updateBuffered(event.currentTarget)}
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
          role="status"
          aria-label="Loading video"
        >
          <div
            className="h-12 w-12 animate-spin rounded-full border-[3px] border-white/25 border-t-[var(--brand)]"
            role="presentation"
          />
        </div>
      ) : null}

      <PlayerControls
        visible={controlsShown}
        title={title}
        subtitle={subtitle}
        playing={playing}
        currentTime={currentTime}
        duration={duration}
        bufferedEnd={bufferedEnd}
        volume={volume}
        muted={muted}
        fullscreen={fullscreen}
        audioTracks={playback?.audioTracks ?? []}
        subtitleTracks={playback?.subtitleTracks ?? []}
        audioIndex={audioIndex ?? playback?.audioStreamIndex ?? 0}
        subtitleIndex={subtitleIndex ?? playback?.subtitleStreamIndex ?? -1}
        streamInfo={streamInfo}
        trickplay={trickplay}
        prompt={prompt}
        watchTogether={
          watchTogether
            ? {
                active: watchTogether.active,
                roomCode: watchTogether.roomCode,
                connected: watchTogether.connected,
                members: watchTogether.members,
                error: watchTogether.error,
                busy: watchTogether.busy,
                onStart: () => {
                  void watchTogether.createAndShare()
                },
                onCopy: watchTogether.copyLink,
                onLeave: watchTogether.leave,
              }
            : null
        }
        onBack={onBack}
        onTogglePlay={togglePlay}
        onSeek={seekTo}
        onSeekBy={seekBy}
        onVolumeChange={changeVolume}
        onToggleMute={toggleMute}
        onSelectAudio={(index) => {
          setAudioIndex(index)
          void loadPlayback({ audioStreamIndex: index })
        }}
        onSelectSubtitle={selectSubtitle}
        onNextEpisode={nextEpisode && onNextEpisode ? onNextEpisode : undefined}
        onToggleFullscreen={toggleFullscreen}
        onMenuOpenChange={onMenuOpenChange}
      />

      {error ? (
        <div
          role="alert"
          className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-4 bg-black/85 px-6 text-center"
        >
          <p className="m-0 max-w-md text-[var(--danger)]">{error}</p>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() =>
                void loadPlayback({
                  audioStreamIndex: audioIndex ?? undefined,
                })
              }
              className={`${primaryButton} h-11 px-6`}
            >
              Try again
            </button>
            <button type="button" onClick={onBack} className={`${translucentButton} h-11 px-6`}>
              Back
            </button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
