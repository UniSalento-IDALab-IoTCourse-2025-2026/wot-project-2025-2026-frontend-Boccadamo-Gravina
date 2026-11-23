import { useState } from 'react'
import { NavLink, Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { ROUTES } from '../../constants/routes'
import { Leaf } from 'lucide-react'

function NavItem({ to, children, onClick, mobile = false }) {
  return (
    <NavLink
      to={to}
      onClick={onClick}
      className={({ isActive }) =>
        `rounded-lg font-body text-sm font-medium transition-colors ${
          mobile ? 'block px-3 py-2' : 'px-3 py-1.5'
        } ${
          isActive
            ? 'text-secondary bg-accent-soft font-semibold'
            : 'text-ink-2 hover:text-ink hover:bg-bg-soft'
        }`
      }
    >
      {children}
    </NavLink>
  )
}

function Avatar({ name }) {
  const initials = name
    ? name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase()
    : '?'
  return (
    <div className="w-8 h-8 rounded-full bg-accent-soft border border-accent/25 text-secondary text-xs font-semibold flex items-center justify-center select-none">
      {initials}
    </div>
  )
}

function HamburgerIcon({ open }) {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
      {open ? (
        <path
          d="M5 5l10 10M15 5L5 15"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      ) : (
        <>
          <path d="M3 5h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <path d="M3 10h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <path d="M3 15h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </>
      )}
    </svg>
  )
}

export default function Navbar() {
  const { isAuthenticated, user, login, logout } = useAuth()
  const [isMenuOpen, setIsMenuOpen] = useState(false)

  const closeMenu = () => setIsMenuOpen(false)

  // Costruisco la lista dei link in base al ruolo una sola volta,
  // così la riuso identica sia nella riga desktop che nella tendina mobile.
  function getNavLinks() {
    if (!isAuthenticated) {
      return [{ to: ROUTES.home, label: 'Home' }]
    }

    if (user?.role === 'CITIZEN') {
      return [
        { to: ROUTES.users, label: "Esplora l'utenza" },
      ]
    }

    if (user?.role === 'ADMIN') {
      return [
        { to: ROUTES.users, label: "Esplora l'utenza" },
      ]
    }

    return []
  }

  const navLinks = getNavLinks()

  return (
    <nav className="sticky top-0 z-50 bg-surface/90 backdrop-blur border-b border-line">
      <div className="h-16 flex items-center px-4 sm:px-6 gap-4 lg:gap-6">

        {/* Logo */}
        <Link to={ROUTES.home} className="flex items-center gap-2 shrink-0">
          <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-accent to-accent-strong flex items-center justify-center shadow-card-sm">
            <Leaf color="#fdfcf9" size={16} />
          </span>
          <span className="font-head font-semibold text-ink text-base leading-none tracking-tight">
            One<span className="font-bold text-primary">Health</span>
          </span>
        </Link>

        {/* Links - solo da lg in su */}
        <div className="hidden lg:flex items-center gap-1 flex-1">
          {navLinks.map((link) => (
            <NavItem key={link.to + link.label} to={link.to}>
              {link.label}
            </NavItem>
          ))}
        </div>

        {/* Spacer per spingere a destra su mobile, dato che i link sono nascosti */}
        <div className="flex-1 lg:hidden" />

        {/* Right side - sempre visibile */}
        <div className="flex items-center gap-3 shrink-0">
          {!isAuthenticated && (
            <button
              onClick={login}
              className="px-4 py-1.5 rounded-lg bg-primary text-surface text-sm font-semibold hover:bg-secondary transition-colors cursor-pointer"
            >
              Accedi
            </button>
          )}

          {isAuthenticated && (
            <>
              {user?.name && <Avatar name={user.name} />}
              <button
                onClick={logout}
                className="px-3 py-1.5 rounded-lg bg-danger/10 text-danger text-sm font-medium hover:bg-danger hover:text-surface transition-colors cursor-pointer"
              >
                Logout
              </button>
            </>
          )}

          {/* Hamburger - solo sotto lg */}
          <button
            onClick={() => setIsMenuOpen((v) => !v)}
            className="lg:hidden p-2 -mr-1 rounded-lg text-ink-2 hover:text-ink hover:bg-bg-soft transition-colors cursor-pointer"
            aria-label={isMenuOpen ? 'Chiudi menu' : 'Apri menu'}
            aria-expanded={isMenuOpen}
          >
            <HamburgerIcon open={isMenuOpen} />
          </button>
        </div>
      </div>

      {/* Tendina mobile */}
      {isMenuOpen && (
        <div className="lg:hidden border-t border-line bg-surface px-4 py-3 flex flex-col gap-1">
          {navLinks.map((link) => (
            <NavItem key={link.to + link.label} to={link.to} onClick={closeMenu} mobile>
              {link.label}
            </NavItem>
          ))}
        </div>
      )}
    </nav>
  )
}