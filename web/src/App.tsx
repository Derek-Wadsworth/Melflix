import { useEffect } from 'react'
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigationType,
} from 'react-router-dom'
import { AuthProvider, useAuth } from './auth/AuthContext'
import { AvatarProvider } from './auth/AvatarContext'
import { ProtectedRoute } from './auth/ProtectedRoute'
import { AppShell } from './components/AppShell'
import { DetailModal } from './components/DetailModal'
import type { DetailLocationState } from './lib/detailNav'
import { FavoritesPage } from './pages/FavoritesPage'
import { HomePage } from './pages/HomePage'
import { LibraryPage } from './pages/LibraryPage'
import { LoginPage } from './pages/LoginPage'
import { ProfilePage } from './pages/ProfilePage'
import { SearchPage } from './pages/SearchPage'
import { WatchPage } from './pages/WatchPage'
import { MusicPage } from './pages/MusicPage'
import { YouTubePage } from './pages/YouTubePage'
import { YouTubeWatchPage } from './pages/YouTubeWatchPage'

export default function App() {
  return (
    <AuthProvider>
      <AvatarProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </AvatarProvider>
    </AuthProvider>
  )
}

function AppRoutes() {
  const location = useLocation()
  const navigationType = useNavigationType()

  // A title opened from a page renders as a modal over that page, which stays
  // mounted (and scrolled where it was) as the "background" location.
  const background = (location.state as DetailLocationState | null)?.backgroundLocation
  const pageLocation = background ?? location
  const { pathname, search } = pageLocation

  // New pages start at the top; Back/Forward keep the browser's restored position.
  useEffect(() => {
    if (navigationType !== 'POP') window.scrollTo(0, 0)
    // Only react to the page changing, not to how we got here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, search])

  return (
    <>
      <Routes location={pageLocation}>
        <Route path="/login" element={<LoginPage />} />
        <Route element={<ProtectedRoute />}>
          <Route path="watch/:itemId" element={<WatchPage />} />
          <Route path="youtube/watch/:videoId" element={<YouTubeWatchPage />} />
          <Route element={<AppShell />}>
            <Route index element={<HomePage />} />
            <Route path="library" element={<LibraryPage />} />
            <Route path="youtube" element={<YouTubePage />} />
            <Route path="music" element={<MusicPage />} />
            <Route path="favorites" element={<FavoritesPage />} />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="search" element={<SearchPage />} />
            {/* A direct link to a title shows Home behind the modal. */}
            <Route path="title/:itemId" element={<HomePage />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      <Routes>
        <Route path="title/:itemId" element={<DetailModalRoute />} />
        <Route path="*" element={null} />
      </Routes>
    </>
  )
}

function DetailModalRoute() {
  const { status } = useAuth()
  return status === 'authenticated' ? <DetailModal /> : null
}
