import { useEffect, useRef, useState, type FocusEvent } from 'react'

/**
 * Disclosure-style dropdown: closes on outside press, Escape (returning focus
 * to the trigger) and when keyboard focus leaves it.
 *
 * Mark the trigger with `data-dropdown-trigger` and give the panel
 * `tabIndex={-1}` so clicks on its padding don't count as focus leaving.
 */
export function useDropdown<T extends HTMLElement = HTMLDivElement>() {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<T>(null)

  useEffect(() => {
    if (!open) return

    function onPointerDown(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      setOpen(false)
      rootRef.current
        ?.querySelector<HTMLElement>('[data-dropdown-trigger]')
        ?.focus()
    }

    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  function onBlur(event: FocusEvent<T>) {
    if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false)
  }

  return { open, setOpen, rootRef, onBlur }
}
