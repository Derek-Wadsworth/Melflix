import { useState, type ReactNode } from 'react'
import { Link, useLocation, type Location } from 'react-router-dom'
import { useScrolled } from '../hooks/useScrolled'
import {
  BookmarkIcon,
  ClipIcon,
  FilmIcon,
  HomeIcon,
  MusicIcon,
  TvIcon,
} from './icons'
import { NotificationsMenu } from './NotificationsMenu'
import { ProfileMenu } from './ProfileMenu'
import { SearchBar } from './SearchBar'

type NavItem = {
  label: string
  to: string
  icon: ReactNode
  isActive: (location: Location) => boolean
}

function libraryType(location: Location): string | null {
  if (location.pathname !== '/library') return null
  return new URLSearchParams(location.search).get('type')
}

const NAV_ITEMS: NavItem[] = [
  {
    label: 'Home',
    to: '/',
    icon: <HomeIcon />,
    isActive: (location) => location.pathname === '/',
  },
  {
    label: 'Movies',
    to: '/library?type=Movie',
    icon: <FilmIcon />,
    isActive: (location) => libraryType(location) === 'Movie',
  },
  {
    label: 'Shows',
    to: '/library?type=Series',
    icon: <TvIcon />,
    isActive: (location) => libraryType(location) === 'Series',
  },
  {
    label: 'YouTube',
    to: '/youtube',
    icon: <ClipIcon />,
    isActive: (location) => location.pathname.startsWith('/youtube'),
  },
  {
    label: 'Music',
    to: '/music',
    icon: <MusicIcon />,
    isActive: (location) => location.pathname.startsWith('/music'),
  },
  {
    label: 'My List',
    to: '/favorites',
    icon: <BookmarkIcon />,
    isActive: (location) => location.pathname === '/favorites',
  },
]

/**
 * Top navigation. Transparent over the hero, then fades to a solid blurred bar
 * once the page scrolls. Links collapse into the bottom TabBar on phones.
 */
export function NavBar() {
  const location = useLocation()
  const scrolled = useScrolled()
  const [searchOpen, setSearchOpen] = useState(false)

  return (
    <header
      className="fixed inset-x-0 top-0 z-40 pt-[env(safe-area-inset-top)]"
      // Keeps the right-hand cluster still while a modal locks page scroll.
      style={{ paddingRight: 'var(--scroll-lock-pad, 0px)' }}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[140%] bg-gradient-to-b from-black/80 via-black/35 to-transparent"
      />
      <div
        aria-hidden
        className={`pointer-events-none absolute inset-0 bg-[color-mix(in_srgb,var(--bg)_94%,transparent)] backdrop-blur-md transition-opacity duration-300 ${
          scrolled ? 'opacity-100' : 'opacity-0'
        }`}
      />

      <div className="page-x relative flex h-[var(--nav-h)] items-center gap-4 md:gap-9">
        <Link
          to="/"
          aria-label="MelFlix home"
          className={`shrink-0 text-[1.65rem] font-extrabold leading-none tracking-[-0.04em] text-[var(--brand)] no-underline md:text-[1.85rem] ${
            searchOpen ? 'max-md:hidden' : ''
          }`}
        >
          MelFlix
        </Link>

        <nav aria-label="Primary" className="hidden items-center gap-5 md:flex">
          {NAV_ITEMS.map((item) => {
            const active = item.isActive(location)
            return (
              <Link
                key={item.label}
                to={item.to}
                aria-current={active ? 'page' : undefined}
                className={`text-sm no-underline transition-colors duration-200 ${
                  active
                    ? 'font-semibold text-white'
                    : 'text-[var(--text)] hover:text-[var(--muted)]'
                }`}
              >
                {item.label}
              </Link>
            )
          })}
        </nav>

        <div
          className={`ml-auto flex items-center gap-1 md:gap-3 ${
            searchOpen ? 'max-md:flex-1' : ''
          }`}
        >
          <SearchBar onExpandedChange={setSearchOpen} />
          <div className={`flex items-center gap-1 md:gap-3 ${searchOpen ? 'max-md:hidden' : ''}`}>
            <NotificationsMenu />
            <ProfileMenu />
          </div>
        </div>
      </div>
    </header>
  )
}

/** Bottom tab bar shown on phones in place of the nav links. */
export function TabBar() {
  const location = useLocation()

  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[color-mix(in_srgb,var(--bg)_94%,transparent)] pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
    >
      <ul className="m-0 flex h-14 list-none items-stretch p-0">
        {NAV_ITEMS.map((item) => {
          const active = item.isActive(location)
          return (
            <li key={item.label} className="flex-1">
              <Link
                to={item.to}
                aria-current={active ? 'page' : undefined}
                className={`flex h-full flex-col items-center justify-center gap-1 text-[0.65rem] font-medium no-underline transition-colors duration-200 focus-visible:outline-offset-[-2px] ${
                  active ? 'text-white' : 'text-[var(--muted)]'
                }`}
              >
                <span className="text-[1.35rem] leading-none">{item.icon}</span>
                {item.label}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
