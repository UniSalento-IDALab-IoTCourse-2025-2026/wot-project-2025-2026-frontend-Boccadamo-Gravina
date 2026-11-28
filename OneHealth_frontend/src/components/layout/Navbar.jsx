import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft, ClipboardCheck, Leaf, PanelLeft, SlidersHorizontal } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { ROUTES } from '../../constants/routes'

export default function Navbar({ isWhatIfMode = false, onToggleAdminDrawer }) {
  const { isAuthenticated, user, login, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const isAdmin = isAuthenticated && user?.role === 'ADMIN'
  const isCitizen = isAuthenticated && user?.role === 'CITIZEN'
  const isOnQuestionnaire = location.pathname === ROUTES.questionnaire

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

        {/* Destra: Placeholder Questionario + Auth */}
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