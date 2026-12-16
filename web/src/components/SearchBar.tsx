import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { getPosterImageUrl } from '../lib/images'
import { getItemTitle, searchItems } from '../lib/library'
import {
  fetchChannelCatalog,
  fetchMusicCatalog,
  fetchYoutubeCatalog,
  searchScopeFromPath,
  searchYoutubeVideos,
  youtubeWatchPath,
  type SearchMediaScope,
} from '../lib/youtube'
import { SearchIcon } from './icons'
import { TitleLink } from './TitleLink'

const DEBOUNCE_MS = 280
const MIN_CHARS = 2

type SearchBarProps = {
  /** Lets the nav make room for the field on small screens. */
  onExpandedChange?: (expanded: boolean) => void
}

function catalogQueryKey(scope: SearchMediaScope) {
  if (scope === 'youtube') return ['youtube', 'catalog', 'channels'] as const
  if (scope === 'music') return ['youtube', 'catalog', 'music'] as const
  return ['youtube', 'catalog'] as const
}

function fetchCatalogForScope(scope: SearchMediaScope, signal?: AbortSignal) {
  if (scope === 'youtube') return fetchChannelCatalog(signal)
  if (scope === 'music') return fetchMusicCatalog(signal)
  return fetchYoutubeCatalog(signal)
}

/**
 * Nav search: a magnifier icon that expands into a field with live results.
 * On /youtube and /music it only searches that section’s videos.
 * Press "/" anywhere to open it.
 */
export function SearchBar({ onExpandedChange }: SearchBarProps) {
  const { session } = useAuth()
  const userId = session!.userId
  const navigate = useNavigate()
  const location = useLocation()
  const scope = searchScopeFromPath(location.pathname)
  const scopedToSection = scope !== 'all'
  const inputId = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const valueRef = useRef('')

  const [expanded, setExpanded] = useState(false)
  const [value, setValue] = useState('')
  const [debounced, setDebounced] = useState('')
  const [panelOpen, setPanelOpen] = useState(false)

  useEffect(() => {
    valueRef.current = value
    const handle = window.setTimeout(() => setDebounced(value.trim()), DEBOUNCE_MS)
    return () => window.clearTimeout(handle)
  }, [value])

  useEffect(() => {
    onExpandedChange?.(expanded)
    if (expanded) inputRef.current?.focus()
  }, [expanded, onExpandedChange])

  useEffect(() => {
    function onDocPointerDown(event: MouseEvent) {
      if (rootRef.current?.contains(event.target as Node)) return
      setPanelOpen(false)
      if (!valueRef.current.trim()) setExpanded(false)
    }
    function onKey(event: KeyboardEvent) {
      if (
        event.key === '/' &&
        !(event.target instanceof HTMLInputElement) &&
        !(event.target instanceof HTMLTextAreaElement) &&
        !(event.target instanceof HTMLSelectElement)
      ) {
        event.preventDefault()
        setExpanded(true)
        setPanelOpen(true)
        inputRef.current?.focus()
      }
    }
    document.addEventListener('mousedown', onDocPointerDown)
    window.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDocPointerDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [])

  const libraryQuery = useQuery({
    queryKey: ['library', 'search', userId, debounced],
    queryFn: () => searchItems(userId, debounced, 6),
    enabled: !scopedToSection && debounced.length >= MIN_CHARS,
  })

  const videoCatalogQuery = useQuery({
    queryKey: catalogQueryKey(scope),
    queryFn: ({ signal }) => fetchCatalogForScope(scope, signal),
    staleTime: 1000 * 60 * 30,
    enabled: debounced.length >= MIN_CHARS,
  })

  const videoResults = useMemo(
    () => searchYoutubeVideos(videoCatalogQuery.data ?? [], debounced, scopedToSection ? 8 : 4),
    [videoCatalogQuery.data, debounced, scopedToSection],
  )

  const libraryResults = scopedToSection ? [] : (libraryQuery.data ?? [])
  const showPanel = expanded && panelOpen && value.trim().length >= MIN_CHARS
  const waiting =
    (!scopedToSection && libraryQuery.isFetching) ||
    videoCatalogQuery.isFetching ||
    debounced !== value.trim()
  const totalHits = libraryResults.length + videoResults.length

  const placeholder =
    scope === 'youtube'
      ? 'Search YouTube…'
      : scope === 'music'
        ? 'Search music…'
        : 'Titles, genres, tags…'

  function reset() {
    setPanelOpen(false)
    setValue('')
    setExpanded(false)
  }

  function goToSearch(term: string) {
    const q = term.trim()
    if (!q) return
    setPanelOpen(false)
    const params = new URLSearchParams({ q })
    if (scope !== 'all') params.set('scope', scope)
    navigate(`/search?${params}`)
  }

  return (
    <div
      ref={rootRef}
      className={`relative flex items-center ${expanded ? 'max-md:flex-1' : ''}`}
      onBlur={(event) => {
        if (rootRef.current?.contains(event.relatedTarget)) return
        setPanelOpen(false)
        if (!valueRef.current.trim()) setExpanded(false)
      }}
    >
      <div
        role="search"
        className={`flex h-9 items-center overflow-hidden rounded-sm border transition-[width,background-color,border-color] duration-300 ease-[var(--ease)] ${
          expanded
            ? 'w-full border-white/70 bg-black/80 md:w-64'
            : 'w-9 border-transparent bg-transparent'
        }`}
      >
        <button
          type="button"
          aria-label={expanded ? 'Search' : 'Open search'}
          aria-expanded={expanded}
          onClick={() => {
            if (!expanded) {
              setExpanded(true)
              setPanelOpen(true)
            } else if (value.trim()) {
              goToSearch(value)
            } else {
              setExpanded(false)
            }
          }}
          className="flex h-9 w-9 shrink-0 items-center justify-center text-xl text-white transition-colors hover:text-[var(--muted)]"
        >
          <SearchIcon />
        </button>

        {expanded ? (
          <>
            <label className="sr-only" htmlFor={inputId}>
              {placeholder}
            </label>
            <input
              ref={inputRef}
              id={inputId}
              type="search"
              value={value}
              placeholder={placeholder}
              autoComplete="off"
              className="h-full min-w-0 flex-1 border-0 bg-transparent pr-2 text-sm text-white outline-none placeholder:text-[var(--muted)]"
              onChange={(event) => {
                setValue(event.target.value)
                setPanelOpen(true)
              }}
              onFocus={() => setPanelOpen(true)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  goToSearch(value)
                }
                if (event.key === 'Escape') {
                  event.stopPropagation()
                  if (value) setValue('')
                  else setExpanded(false)
                  setPanelOpen(false)
                }
              }}
            />
          </>
        ) : null}
      </div>

      {showPanel ? (
        <div className="absolute right-0 top-[calc(100%+0.5rem)] z-50 w-[min(26rem,calc(100vw-2rem))] overflow-hidden rounded-md border border-white/10 bg-[#1a1a1a] shadow-2xl shadow-black/60">
          {waiting && totalHits === 0 ? (
            <ul className="py-2" aria-busy="true" aria-label="Searching">
              {[0, 1, 2].map((index) => (
                <li key={index} className="flex items-center gap-3 px-3 py-2">
                  <div className="skeleton h-14 w-10 shrink-0 rounded-sm" />
                  <div className="flex-1 space-y-2">
                    <div className="skeleton h-3 w-2/3 rounded" />
                    <div className="skeleton h-2.5 w-1/3 rounded" />
                  </div>
                </li>
              ))}
            </ul>
          ) : totalHits === 0 ? (
            <p className="px-4 py-4 text-sm text-[var(--muted)]">
              No titles match “{value.trim()}”.
            </p>
          ) : (
            <ul className="max-h-[min(24rem,60vh)] overflow-y-auto py-1">
              {libraryResults.map((item) => {
                const poster = getPosterImageUrl(item, 96)
                const title = getItemTitle(item)
                return (
                  <li key={item.Id}>
                    <TitleLink
                      itemId={item.Id!}
                      onClick={reset}
                      className="flex items-center gap-3 px-3 py-2 no-underline transition-colors hover:bg-white/10 focus-visible:bg-white/10 focus-visible:outline-offset-[-2px]"
                    >
                      <div className="h-14 w-10 shrink-0 overflow-hidden rounded-sm bg-[var(--surface-2)]">
                        {poster ? (
                          <img src={poster} alt="" className="h-full w-full object-cover" />
                        ) : null}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-white">{title}</p>
                        <p className="truncate text-xs text-[var(--muted)]">
                          {[item.Type, item.ProductionYear].filter(Boolean).join(' · ')}
                        </p>
                      </div>
                    </TitleLink>
                  </li>
                )
              })}
              {videoResults.map((video) => (
                <li key={`yt-${video.id}`}>
                  <Link
                    to={youtubeWatchPath(video.id)}
                    state={{
                      video,
                      backTo: scope === 'music' ? '/music' : scope === 'youtube' ? '/youtube' : undefined,
                    }}
                    onClick={reset}
                    className="flex items-center gap-3 px-3 py-2 no-underline transition-colors hover:bg-white/10 focus-visible:bg-white/10 focus-visible:outline-offset-[-2px]"
                  >
                    <div className="h-14 w-[5.25rem] shrink-0 overflow-hidden rounded-sm bg-[var(--surface-2)]">
                      <img
                        src={video.thumbnailUrl}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-white">{video.title}</p>
                      <p className="truncate text-xs text-[var(--muted)]">
                        {[video.channelName, ...(video.tags ?? []).slice(0, 2)]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <button
            type="button"
            onClick={() => goToSearch(value)}
            className="block w-full border-t border-white/10 px-4 py-2.5 text-left text-sm font-medium text-white transition-colors hover:bg-white/10 focus-visible:outline-offset-[-2px]"
          >
            See all results for “{value.trim()}”
          </button>
        </div>
      ) : null}
    </div>
  )
}
