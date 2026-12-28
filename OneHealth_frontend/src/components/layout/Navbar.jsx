import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft, Bell, CheckCheck, ClipboardCheck, Leaf, PanelLeft, SlidersHorizontal } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useNotifications } from '../../hooks/useNotifications'
import { ROUTES } from '../../constants/routes'

export default function Navbar({ isWhatIfMode = false, onToggleAdminDrawer }) {
  const { isAuthenticated, user, login, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const isAdmin = isAuthenticated && user?.role === 'ADMIN'
  const isCitizen = isAuthenticated && user?.role === 'CITIZEN'
  const isOnQuestionnaire = location.pathname === ROUTES.questionnaire

  const { notifications, unreadCount, markAsRead, markAllAsRead } = useNotifications({ enabled: isAdmin })

  const [dropdownOpen, setDropdownOpen] = useState(false)
  const dropdownRef = useRef(null)

  useEffect(() => {
    function handleClickOutside(e) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  if (isWhatIfMode) {
    return (
      <header className="sticky top-0 z-50 h-16 bg-slate-900/95 backdrop-blur border-b border-slate-800 px-4 sm:px-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate(ROUTES.home)}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-medium transition-colors cursor-pointer"
          >
            <ArrowLeft size={16} />
            <span>Esci da What-If</span>
          </button>
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-400">
            <SlidersHorizontal size={16} />
            Simulatore What-If
          </span>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={logout}
            className="px-3 py-1.5 rounded-lg bg-rose-500/15 text-rose-300 hover:bg-rose-500 hover:text-white text-sm font-medium transition-colors cursor-pointer"
          >
            Logout
          </button>
        </div>
      </header>
    )
  }

  return (
    <nav className="sticky top-0 z-50 bg-surface/90 backdrop-blur border-b border-line">
      <div className="h-16 flex items-center justify-between px-4 sm:px-6 gap-3">
        {/* Sinistra: Drawer Admin (mobile) + Logo (torna sempre alla Mappa/Home) */}
        <div className="flex items-center gap-3 shrink-0">
          {isAdmin && (
            <button
              type="button"
              onClick={onToggleAdminDrawer}
              className="lg:hidden p-2 -ml-1 rounded-lg text-ink-2 hover:text-ink hover:bg-bg-soft transition-colors cursor-pointer"
              aria-label="Apri menu amministratore"
            >
              <PanelLeft size={19} />
            </button>
          )}

          <Link to={ROUTES.home} className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-accent to-accent-strong flex items-center justify-center shadow-card-sm">
              <Leaf color="#fdfcf9" size={16} />
            </span>
            <span className="font-head font-semibold text-ink text-base leading-none tracking-tight">
              One<span className="font-bold text-primary">Health</span>
            </span>
          </Link>
        </div>

        {/* Destra: Questionario + Campanella + Auth */}
        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
          {/* TODO: Placeholder Questionario Giornaliero (collegare stato real-time: es. user?.hasCompletedDailySurvey) */}
          {isCitizen && !isOnQuestionnaire && (
            <NavLink
              to={ROUTES.questionnaire}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-accent-soft hover:bg-accent/20 text-secondary border border-accent/30 text-xs sm:text-sm font-semibold transition-colors"
            >
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-primary" />
              </span>
              <ClipboardCheck size={15} className="shrink-0" />
              <span>Questionario giornaliero</span>
            </NavLink>
          )}

          {/* Campanella notifiche — solo ADMIN */}
          {isAdmin && (
            <div className="relative" ref={dropdownRef}>
              <button
                type="button"
                onClick={() => setDropdownOpen((v) => !v)}
                className="relative p-2 rounded-lg text-ink-2 hover:text-ink hover:bg-bg-soft transition-colors cursor-pointer"
                aria-label="Notifiche"
              >
                <Bell size={19} />
                {unreadCount > 0 && (
                  <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-danger text-surface text-[10px] font-bold flex items-center justify-center leading-none">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {dropdownOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-surface border border-line rounded-2xl shadow-[var(--shadow-card)] z-50 overflow-hidden">
                  <div className="flex items-center justify-between px-4 py-3 border-b border-line">
                    <span className="text-sm font-bold text-ink">Notifiche</span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllAsRead}
                        className="inline-flex items-center gap-1 text-xs text-primary hover:underline font-medium cursor-pointer"
                      >
                        <CheckCheck size={13} />
                        Segna tutte come lette
                      </button>
                    )}
                  </div>

                  <div className="max-h-80 overflow-y-auto divide-y divide-line">
                    {notifications.length === 0 ? (
                      <p className="text-xs text-ink-3 text-center py-6">Nessuna notifica</p>
                    ) : (
                      notifications.slice(0, 20).map((n) => (
                        <div
                          key={n.id}
                          className={`px-4 py-3 flex items-start gap-3 transition-colors ${
                            n.read ? 'bg-surface' : 'bg-accent-soft'
                          }`}
                        >
                          <div className="flex-1 min-w-0">
                            <p className={`text-xs font-semibold truncate ${n.read ? 'text-ink-2' : 'text-ink'}`}>
                              {n.title}
                            </p>
                            <p className="text-xs text-ink-3 mt-0.5 line-clamp-2">{n.body}</p>
                            <p className="text-[10px] text-ink-3 mt-1">
                              {new Date(n.created_at).toLocaleString('it-IT')}
                            </p>
                          </div>
                          {!n.read && (
                            <button
                              type="button"
                              onClick={() => markAsRead(n.id)}
                              className="shrink-0 mt-0.5 text-primary hover:text-secondary cursor-pointer"
                              aria-label="Segna come letta"
                            >
                              <CheckCheck size={15} />
                            </button>
                          )}
                        </div>
                      ))
                    )}
                  </div>

                  <div className="px-4 py-2.5 border-t border-line">
                    <Link
                      to={ROUTES.admin.notifications}
                      onClick={() => setDropdownOpen(false)}
                      className="text-xs text-primary hover:underline font-medium"
                    >
                      Vedi tutte le notifiche →
                    </Link>
                  </div>
                </div>
              )}
            </div>
          )}

          {!isAuthenticated ? (
            <button
              type="button"
              onClick={login}
              className="px-4 py-1.5 rounded-lg bg-primary text-surface text-sm font-semibold hover:bg-secondary transition-colors cursor-pointer"
            >
              Accedi
            </button>
          ) : (
            <button
              type="button"
              onClick={logout}
              className="px-3 py-1.5 rounded-full bg-danger/10 text-danger text-sm font-medium hover:bg-danger hover:text-surface transition-colors cursor-pointer"
            >
              Logout
            </button>
          )}
        </div>
      </div>
    </nav>
  )
}
