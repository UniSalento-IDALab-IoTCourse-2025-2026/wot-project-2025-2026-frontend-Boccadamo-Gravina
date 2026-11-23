import { Link } from 'react-router-dom'
import { Compass } from 'lucide-react'
import { ROUTES } from '../constants/routes'

export default function Page404() {
  return (
    <main className="flex flex-col items-center justify-center min-h-screen bg-bg-page font-body gap-4 px-4 text-center">
      <div className="w-16 h-16 rounded-xl2 bg-accent-soft border border-accent/25 flex items-center justify-center mb-2 shadow-card-sm">
        <Compass className="w-8 h-8 text-primary" strokeWidth={2} />
      </div>

      <span className="font-head text-sm font-semibold uppercase tracking-widest text-accent">
        Errore 404
      </span>

      <h1 className="text-3xl sm:text-4xl font-head font-bold text-ink tracking-tight">
        Pagina non trovata
      </h1>

      <p className="text-ink-2 text-base max-w-sm leading-relaxed">
        L&apos;indirizzo che stai cercando non esiste o è stato spostato.
      </p>

      <Link
        to={ROUTES.home}
        className="mt-2 px-5 py-2.5 rounded-xl bg-primary text-surface text-sm font-semibold hover:bg-secondary transition-colors shadow-card-sm"
      >
        Torna alla home
      </Link>
    </main>
  )
}