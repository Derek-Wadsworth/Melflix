/** Minimal YouTube IFrame API surface used by MusicHero. */

export type YoutubePlayer = {
  playVideo: () => void
  pauseVideo: () => void
  mute: () => void
  unMute: () => void
  isMuted: () => boolean
  setVolume?: (volume: number) => void
  destroy: () => void
}

type YoutubePlayerConstructor = new (
  element: HTMLElement | string,
  options: {
    videoId: string
    width?: string | number
    height?: string | number
    playerVars?: Record<string, string | number>
    events?: {
      onReady?: (event: { target: YoutubePlayer }) => void
      onStateChange?: (event: { data: number; target: YoutubePlayer }) => void
    }
  },
) => YoutubePlayer

type YoutubeNamespace = {
  Player: YoutubePlayerConstructor
  PlayerState: {
    ENDED: number
    PLAYING: number
    PAUSED: number
    BUFFERING: number
    CUED: number
  }
}

declare global {
  interface Window {
    YT?: YoutubeNamespace
    onYouTubeIframeAPIReady?: () => void
  }
}

let apiPromise: Promise<YoutubeNamespace> | null = null

/** Load https://www.youtube.com/iframe_api once and resolve with `window.YT`. */
export function loadYoutubeIframeApi(): Promise<YoutubeNamespace> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('YouTube IFrame API needs a browser.'))
  }
  if (window.YT?.Player) return Promise.resolve(window.YT)
  if (apiPromise) return apiPromise

  apiPromise = new Promise((resolve, reject) => {
    const prior = window.onYouTubeIframeAPIReady
    window.onYouTubeIframeAPIReady = () => {
      prior?.()
      if (window.YT?.Player) resolve(window.YT)
      else reject(new Error('YouTube IFrame API loaded without YT.Player.'))
    }

    if (!document.querySelector('script[data-melflix-yt-api]')) {
      const script = document.createElement('script')
      script.src = 'https://www.youtube.com/iframe_api'
      script.async = true
      script.dataset.melflixYtApi = '1'
      script.onerror = () => {
        apiPromise = null
        reject(new Error('Failed to load YouTube IFrame API.'))
      }
      document.head.appendChild(script)
    }
  })

  return apiPromise
}
