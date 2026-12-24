import { POLLUTANT_META } from '../../../constants/pollutants'

const EXTRA_LABELS = { temperature: 'Temp.', humidity: 'Umid.' }

function metricLabel(key) {
  return POLLUTANT_META[key]?.label || EXTRA_LABELS[key] || key
}

/**
 * Fase EWMA del dispositivo. Ogni inquinante ha il proprio contatore:
 * WARMUP = nessuno attivo, ACTIVE = tutti attivi, PARTIAL = alcuni attivi e altri ancora
 * in warm-up (tipicamente un sensore guasto o rimasto fermo durante l'apprendimento).
 */
export default function EwmaPhaseCell({ ewma }) {
  const phase = ewma?.phase || 'WARMUP'
  const target = ewma?.warmup_target ?? 15
  const metrics = ewma?.metrics || {}
  const active = ewma?.active_metrics || []
  const warmup = ewma?.warmup_metrics || []

  if (phase === 'PARTIAL') {
    const total = active.length + warmup.length
    return (
      <div className="space-y-1">
        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-warning-soft/60 text-ink">
          Parziale ({active.length}/{total} attive)
        </span>
        <div className="flex flex-wrap gap-1">
          {warmup.map((key) => (
            <span
              key={key}
              className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-bg-soft text-ink-2 border border-line-2"
              title="Contatore separato: questa grandezza non rileva ancora anomalie"
            >
              {metricLabel(key)} {metrics[key]?.samples_seen ?? 0}/{target}
            </span>
          ))}
        </div>
        <p className="text-[10px] text-ink-3 max-w-[200px]">
          Le altre grandezze rilevano già anomalie.
        </p>
      </div>
    )
  }

  if (phase === 'ACTIVE') {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-accent-soft text-secondary">
        Attiva ({ewma?.samples_seen ?? 0} campioni)
      </span>
    )
  }

  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-warning-soft/40 text-ink">
      Warm-up ({ewma?.samples_seen ?? 0}/{target})
    </span>
  )
}
