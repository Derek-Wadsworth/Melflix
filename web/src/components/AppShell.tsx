import { Outlet } from 'react-router-dom'
import { HoverPreviewProvider } from './HoverPreview'
import { NavBar, TabBar } from './NavBar'

/** Chrome shared by every browsing page: nav, content area, mobile tab bar. */
export function AppShell() {
  return (
    <div className="min-h-svh bg-[var(--bg)] text-[var(--text)]">
      <a
        href="#main"
        className="sr-only rounded-sm bg-white px-4 py-2 text-sm font-semibold text-black no-underline focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50"
      >
        Skip to content
      </a>
      <NavBar />
      <main id="main" tabIndex={-1} className="pb-[var(--tabbar-h)] outline-none">
        <HoverPreviewProvider>
          <Outlet />
        </HoverPreviewProvider>
      </main>
      <TabBar />
    </div>
  )
}
