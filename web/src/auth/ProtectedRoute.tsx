import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from './AuthContext'

export function ProtectedRoute() {
  const { status } = useAuth()
  const location = useLocation()

  if (status === 'loading') {
    // Placeholder shaped like the home page while the saved session is checked.
    return (
      <div className="min-h-svh bg-[var(--bg)]" role="status" aria-label="Loading MelFlix">
        <div className="page-x flex h-[var(--nav-h)] items-center">
          <span className="text-[1.65rem] font-extrabold leading-none tracking-[-0.04em] text-[var(--brand)] md:text-[1.85rem]">
            MelFlix
          </span>
        </div>
        <div className="page-x mt-4">
          <div className="skeleton h-[min(48vw,60svh)] min-h-[16rem] rounded-md" />
          <div className="skeleton mt-10 h-4 w-40 rounded-sm" />
          <div className="mt-3 flex gap-2 overflow-hidden">
            {Array.from({ length: 6 }, (_, index) => (
              <div key={index} className="skeleton aspect-video w-64 shrink-0 rounded-[4px]" />
            ))}
          </div>
        </div>
      </div>
    )
  }

  if (status !== 'authenticated') {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }

  return <Outlet />
}
