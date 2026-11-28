import { NavLink, useNavigate } from 'react-router-dom'
import {
  Activity,
  BellRing,
  History,
  LayoutDashboard,
  Radio,
  SlidersHorizontal,
} from 'lucide-react'
import { ROUTES } from '../../constants/routes'

const ADMIN_ITEMS = [
  { to: ROUTES.home, label: 'Panoramica', icon: LayoutDashboard, end: true },
  { to: ROUTES.admin.sensors, label: 'Sensori', icon: Radio },
  { to: ROUTES.admin.services, label: 'Stato Microservizi', icon: Activity },
  { to: ROUTES.admin.notifications, label: 'Notifiche', icon: BellRing },
  { to: ROUTES.admin.history, label: 'Storico', icon: History },
]

export default function AdminSidebar({ onNavigate }) {
  const navigate = useNavigate()

  return (
    <aside className="w-64 shrink-0 bg-surface border-r border-line flex flex-col justify-between p-4">
      <div className="space-y-6">
        <div>
          <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-ink-3">
            Controllo Territorio
          </p>
          <nav className="space-y-1">
            {ADMIN_ITEMS.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                onClick={onNavigate}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-accent-soft text-secondary font-semibold'
                      : 'text-ink-2 hover:text-ink hover:bg-bg-soft'
                  }`
                }
              >
                <Icon size={17} />
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="pt-4 border-t border-line">
          <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-ink-3">
            Simulazione Urbana
          </p>
          <button
            type="button"
            onClick={() => {
              onNavigate?.()
              navigate(ROUTES.whatIf)
            }}
            className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-slate-900 text-slate-100 hover:bg-slate-800 transition-colors shadow-card-sm cursor-pointer"
          >
            <span className="flex items-center gap-2 text-sm font-semibold">
              <SlidersHorizontal size={16} className="text-emerald-400" />
              Modalità What-If
            </span>
          </button>
        </div>
      </div>
    </aside>
  )
}