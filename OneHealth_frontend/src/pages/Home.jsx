import { useAuth } from '../context/AuthContext'

export default function Home() {
  const { isAuthenticated, user, register, logout } = useAuth()

  // LANDING PAGE (Utente non autenticato)
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-bg-page font-body">
        <main className="max-w-7xl mx-auto p-6 sm:p-8">
          <header className="mb-8">
            <h1 className="font-head text-ink text-3xl font-semibold tracking-tight">
              Ciao.
            </h1>
          </header>
        </main>
      </div>
    )
  }

  // DASHBOARD (Con Ruolo)
  return (
    <div className="min-h-screen bg-bg-page font-body">
      <main className="max-w-7xl mx-auto p-6 sm:p-8">
        <header className="mb-8">
          <h1 className="font-head text-ink-2 text-2xl sm:text-3xl font-normal tracking-tight">
            Bentornato, <strong className="font-semibold text-ink">{user.username}</strong>.
          </h1>
          <p className="text-ink-3 text-sm sm:text-base pt-1.5">
            Ecco la tua area personale.
          </p>
        </header>

        <div className="bg-surface rounded-xl2 shadow-card border border-line p-6 min-h-[400px]">
          {/*
          {user.role === 'CITIZEN' && (

          )}

          {user.role === 'ADMIN' && (

          )}
          */}
        </div>
      </main>
    </div>
  )
}