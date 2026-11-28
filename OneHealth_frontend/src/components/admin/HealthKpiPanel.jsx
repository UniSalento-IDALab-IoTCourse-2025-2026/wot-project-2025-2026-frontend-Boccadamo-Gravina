import { HeartPulse, TrendingDown, TrendingUp, Users } from 'lucide-react'

const WINDOWS = [
  { key: '7d', label: 'Ultimi 7 giorni' },
  { key: '14d', label: 'Ultimi 14 giorni' },
  { key: '30d', label: 'Ultimi 30 giorni' },
]

export default function HealthKpiPanel({ statsByWindow, selectedWindow, onChangeWindow }) {
  const stats = statsByWindow?.[selectedWindow] || {
    totalResponses: 0,
    coughRatePct: 0,
    shortnessOfBreathPct: 0,
  }

  const isRising = stats.deltaVsBaselinePct > 0

  return (
    <div className="bg-surface border border-line rounded-[var(--radius-xl2)] p-5 shadow-[var(--shadow-card)] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div>
            <div className="flex items-center gap-2">
              <HeartPulse size={17} className="text-primary" />
              <h2 className="text-base font-bold text-ink">
                Sorveglianza Sanitaria Aggregata
              </h2>
            </div>  
            <p className="text-xs text-ink-2">
              Incidenza sintomi respiratori auto-segnalati (dati anonimizzati)
            </p>

          </div>
        </div>

        <div className="flex items-center gap-1.5 bg-bg-soft p-1 rounded-xl border border-line-2">
          {WINDOWS.map((w) => (
            <button
              key={w.key}
              type="button"
              onClick={() => onChangeWindow(w.key)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                selectedWindow === w.key
                  ? 'bg-primary text-surface'
                  : 'text-ink-2 hover:text-ink'
              }`}
            >
              {w.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-stretch gap-3">
        <div className="px-4 py-3 rounded-xl bg-bg-soft border border-line-2">
          <span className="text-xs text-ink-2">Questionari Raccolti</span>
          <div className="flex items-center gap-1.5 mt-1">
            <p className="text-2xl font-bold text-ink">{stats.totalResponses}</p>
            <Users size={18} className="text-primary" />
          </div>
        </div>

        <div className="px-4 py-3 rounded-xl bg-bg-soft border border-line-2">
          <span className="text-xs text-ink-2">Tosse</span>
          <p className="text-2xl font-bold text-ink mt-1">{stats.coughRatePct}%</p>
          <p className="text-[11px] text-ink-3 mt-0.5">dei questionari inviati</p>
        </div>

        <div className="px-4 py-3 rounded-xl bg-bg-soft border border-line-2">
          <span className="text-xs text-ink-2">Affanno</span>
          <p className="text-2xl font-bold text-ink mt-1">{stats.shortnessOfBreathPct}%</p>
          <p className="text-[11px] text-ink-3 mt-0.5">dei questionari inviati</p>
        </div>
      </div>      
    </div>
  )
}