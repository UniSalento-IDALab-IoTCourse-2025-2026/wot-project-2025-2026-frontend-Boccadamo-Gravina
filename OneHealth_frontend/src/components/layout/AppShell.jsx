import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import Navbar from './Navbar'
import AdminSidebar from './AdminSidebar'
import SessionExpiredBanner from '../common/SessionExpiredBanner'
import { useAuth } from '../../context/AuthContext'
import { ROUTES } from '../../constants/routes'

export default function AppShell({ children }) {
  const { isAuthenticated, user } = useAuth()
  const { pathname } = useLocation()
  const [drawerOpen, setDrawerOpen] = useState(false)

  const isWhatIfRoute = pathname === ROUTES.whatIf
  const showAdminSidebar = isAuthenticated && user?.role === 'ADMIN' && !isWhatIfRoute

  return (
    <div
      className={`min-h-screen flex flex-col font-body ${
        isWhatIfRoute ? 'bg-slate-950 text-slate-100' : 'bg-bg-page text-ink'
      }`}
    >
      <Navbar
        isWhatIfMode={isWhatIfRoute}
        onToggleAdminDrawer={() => setDrawerOpen((v) => !v)}
      />

      <div className="flex-1 flex min-w-0">
      {showAdminSidebar && (
        <aside className="hidden lg:flex lg:sticky lg:top-16 lg:h-[calc(100vh-4rem)] lg:self-start shrink-0 overflow-y-auto">
          <AdminSidebar />
        </aside>
      )}

        {showAdminSidebar && drawerOpen && (
          <div className="fixed inset-x-0 top-16 bottom-0 z-40 lg:hidden flex">
            <div
              className="fixed inset-x-0 top-16 bottom-0 bg-ink/40"
              onClick={() => setDrawerOpen(false)}
            />
            <div className="relative z-10 flex h-full overflow-y-auto">
              <AdminSidebar onNavigate={() => setDrawerOpen(false)} />
            </div>
          </div>
        )}

        <main className="flex-1 min-w-0">{children}</main>
      </div>

      <SessionExpiredBanner />
    </div>
  )
}