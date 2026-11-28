import { BrainCircuit, Droplets, Gauge, MapPin, Radio, Thermometer } from 'lucide-react'
import { POLLUTANT_META, POLLUTANTS } from '../../mocks/lecceStations'
import { estimateHealthRiskScore } from '../../mocks/mockDataStore'
import { classifyRatio, classifyRiskScore, getPollutantRatio } from '../../utils/airQualityScale'

export default function StationDetailCard({ station, showHealthScore = false, isAdmin = false }) {
  if (!station) {
    return (
      <div className="bg-surface border border-line rounded-[var(--radius-xl2)] p-5 shadow-[var(--shadow-card-sm)]">
        <p className="text-sm font-semibold text-ink">Seleziona una stazione sulla mappa</p>
        <p className="text-xs text-ink-2 mt-1">
          Clicca su uno dei punti di monitoraggio di Lecce per ispezionare PM2.5, NO₂, O₃, PAH e parametri ambientali.
        </p>
      </div>
    )
  }

  const riskScore = showHealthScore ? estimateHealthRiskScore(station.sensors) : null
  const riskBadge = showHealthScore ? classifyRiskScore(riskScore) : null

  return (
    <div className="bg-surface border border-line rounded-[var(--radius-xl2)] p-5 shadow-[var(--shadow-card)] space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-3">
            {station.device_id}
          </span>
          <h3 className="text-base font-bold text-ink">{station.name}</h3>
        </div>
      </div>

      {showHealthScore && (
        <div className="p-3 rounded-xl bg-accent-soft/60 border border-accent/25 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BrainCircuit size={16} className="text-primary" />
            <div>
              <p className="text-[11px] font-semibold text-ink-2">Health Risk Score</p>
              <p className="text-base font-bold text-ink">{riskScore} / 100</p>
            </div>
          </div>
          <span className={`text-[11px] font-semibold px-2 py-0.5 rounded border ${riskBadge.badgeClass}`}>
            {riskBadge.label}
          </span>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2.5">
        {POLLUTANTS.map((key) => {
          const val = station.sensors?.[key]
          const ratio = getPollutantRatio(key, val)
          const badge = classifyRatio(ratio)
          const meta = POLLUTANT_META[key]

          return (
            <div
              key={key}
              className="p-3 rounded-xl bg-bg-soft border border-line-2 flex flex-col justify-between gap-1.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-ink">{meta.label}</span>
                <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${badge.badgeClass}`}>
                  {badge.label}
                </span>
              </div>
              <div className="flex items-baseline justify-between">
                <span className="text-sm font-bold text-ink">
                  {val} <span className="text-[11px] font-normal text-ink-2">{meta.unit}</span>
                </span>
                <span className="text-[10px] text-ink-3">rif. {meta.whoLimit}</span>
              </div>
            </div>
          )
        })}
      </div>

      <div className="pt-3 border-t border-line-2 flex flex-wrap items-center justify-between gap-3 text-xs text-ink-2">
        <span className="inline-flex items-center gap-1">
          <Thermometer size={14} className="text-primary" />
          {station.sensors?.temperature ?? '--'} °C
        </span>
        <span className="inline-flex items-center gap-1">
          <Droplets size={14} className="text-accent" />
          {station.sensors?.humidity ?? '--'}% UR
        </span>
        <span className="inline-flex items-center gap-1">
          <MapPin size={14} className="text-ink-3" />
          {station.lat?.toFixed(4)}, {station.lon?.toFixed(4)}
        </span>
        { isAdmin && (
          <span className="inline-flex items-center gap-1">
            <Gauge size={14} className="text-ink-3" />
            EWMA: {station.ewma_state}
          </span>
        )}
      </div>
    </div>
  )
}