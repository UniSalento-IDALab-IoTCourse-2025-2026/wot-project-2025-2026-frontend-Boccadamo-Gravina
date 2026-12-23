import { LogIn, TimerOff } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'

/**
 * Avviso non bloccante mostrato quando la sessione Keycloak scade da sola.
 * La pagina resta com'è (si possono ancora leggere i risultati o annotarli);
 * il nuovo accesso ricarica la pagina, quindi parte solo quando lo sceglie l'utente.
 */
export default function SessionExpiredBanner() {
  const { sessionExpired, relogin } = useAuth()
  if (!sessionExpired) return null

  return (
    <div
      role="alert"
      className="fixed inset-x-0 bottom-4 z-[1000] flex justify-center px-4 pointer-events-none"
    >
      <div className="pointer-events-auto flex max-w-xl flex-col sm:flex-row sm:items-center gap-3 rounded-2xl border border-warning/40 bg-surface px-4 py-3 shadow-[var(--shadow-card-lg)]">
        <div className="flex items-start gap-2.5">
          <TimerOff size={18} className="mt-0.5 shrink-0 text-warning" />
          <div className="space-y-0.5">
            <p className="text-sm font-semibold text-ink">Sessione scaduta</p>
            <p className="text-xs leading-relaxed text-ink-2">
              La pagina resta visibile, ma non può caricare nuovi dati né ricalcolare. Accedendo di nuovo
              torni qui, però la pagina viene ricaricata: annota prima ciò che ti serve.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={relogin}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-surface hover:bg-secondary transition-colors cursor-pointer"
        >
          <LogIn size={14} />
          Accedi di nuovo
        </button>
      </div>
    </div>
  )
}
