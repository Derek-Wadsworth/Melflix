import { useEffect, useId, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { getPrimaryImageUrl } from '../lib/images'
import { getItemTitle, searchItems } from '../lib/library'

const DEBOUNCE_MS = 280
const MIN_CHARS = 2

export function SearchBar() {
  const { session } = useAuth()
  const userId = session!.userId
  const navigate = useNavigate()
  const listId = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const [value, setValue] = useState('')
  const [debounced, setDebounced] = useState('')
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const handle = window.setTimeout(() => setDebounced(value.trim()), DEBOUNCE_MS)
    return () => window.clearTimeout(handle)
  }, [value])

  useEffect(() => {
    function onDocClick(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    function onKey(event: KeyboardEvent) {
      if (
        event.key === '/' &&
        !(event.target instanceof HTMLInputElement) &&
        !(event.target instanceof HTMLTextAreaElement) &&
        !(event.target instanceof HTMLSelectElement)
      ) {
        event.preventDefault()
        inputRef.current?.focus()
        setOpen(true)
      }
    }
    document.addEventListener('mousedown', onDocClick)
    window.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDocClick)
      window.removeEventListener('keydown', onKey)
    }
  }, [])

  const resultsQuery = useQuery({
    queryKey: ['library', 'search', userId, debounced],
    queryFn: () => searchItems(userId, debounced, 8),
    enabled: debounced.length >= MIN_CHARS,
  })

  const results = resultsQuery.data ?? []
  const showPanel = open && value.trim().length >= MIN_CHARS

  function goToSearch(term: string) {
    const q = term.trim()
    if (!q) return
    setOpen(false)
    navigate(`/search?q=${encodeURIComponent(q)}`)
  }

  return (
    <div ref={rootRef} className="relative w-full max-w-xs sm:max-w-sm">
      <label className="sr-only" htmlFor={listId}>
        Search library
      </label>
      <input
        ref={inputRef}
        id={listId}
        type="search"
        value={value}
        placeholder="Search…  /"
        autoComplete="off"
        className="w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-sm text-[var(--text)] outline-none transition placeholder:text-[var(--muted)] focus:border-[var(--brand)]"
        onChange={(event) => {
          setValue(event.target.value)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault()
            goToSearch(value)
          }
          if (event.key === 'Escape') {
            setOpen(false)
            inputRef.current?.blur()
          }
        }}
      />

      {showPanel ? (
        <div className="absolute left-0 right-0 top-[calc(100%+0.4rem)] z-30 overflow-hidden rounded-md border border-[var(--border)] bg-[var(--surface)] shadow-lg">
          {resultsQuery.isFetching ? (
            <p className="px-3 py-3 text-sm text-[var(--muted)]">Searching…</p>
          ) : results.length === 0 ? (
            <p className="px-3 py-3 text-sm text-[var(--muted)]">No matches.</p>
          ) : (
            <ul className="max-h-80 overflow-y-auto py-1">
              {results.map((item) => {
                const poster = getPrimaryImageUrl(item, 80)
                const title = getItemTitle(item)
                return (
                  <li key={item.Id}>
                    <Link
                      to={`/title/${item.Id}`}
                      onClick={() => {
                        setOpen(false)
                        setValue('')
                      }}
                      className="flex items-center gap-3 px-3 py-2 no-underline transition hover:bg-[color-mix(in_srgb,var(--brand)_12%,transparent)]"
                    >
                      <div className="h-12 w-8 shrink-0 overflow-hidden rounded-sm bg-[var(--bg)]">
                        {poster ? (
                          <img src={poster} alt="" className="h-full w-full object-cover" />
                        ) : null}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm text-[var(--text-strong)]">{title}</p>
                        <p className="truncate text-xs text-[var(--muted)]">
                          {[item.Type, item.ProductionYear].filter(Boolean).join(' · ')}
                        </p>
                      </div>
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
          <button
            type="button"
            onClick={() => goToSearch(value)}
            className="block w-full border-t border-[var(--border)] px-3 py-2 text-left text-sm text-[var(--brand)] transition hover:bg-[color-mix(in_srgb,var(--brand)_10%,transparent)]"
          >
            View all results for “{value.trim()}”
          </button>
        </div>
      ) : null}
    </div>
  )
}
