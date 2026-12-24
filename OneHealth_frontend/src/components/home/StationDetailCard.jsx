import { BrainCircuit, Clock, Droplets, Gauge, MapPin, Thermometer } from 'lucide-react'
import { NOT_USED_FOR_RISK_NOTE, POLLUTANT_META, POLLUTANTS } from '../../constants/pollutants'
import { classifyRatio, classifyRiskScore, getPollutantRatio, getStationDisplayName } from '../../utils/airQualityScale'
import {
  getMeasurementCoords,
  getMeasurementPollutants,
  getMeasurementTimestamp,
  MEASUREMENTS_EXPIRING_MS,
  EXPIRING_LABEL,
} from '../../utils/measurementRules'

function formatLastSeen(lastSeen, referenceTs) {
  if (!lastSeen) {
    return {
      formatted: 'Non disponibile',
      deltaLabel: 'timestamp assente',
      isStale: true,
    }
  }

  const parsedMs = Date.parse(lastSeen)
  if (!Number.isFinite(parsedMs)) {
    return {
      formatted: String(lastSeen),
      deltaLabel: 'formato non valido',
      isStale: true,
    }
  }

  const formatted = new Intl.DateTimeFormat('it-IT', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(new Date(parsedMs))

  if (referenceTs == null) {
    return {
      formatted,
      deltaLabel: 'nessun riferimento attivo',
      isStale: true,
    }
  }

  const diffMs = Math.max(0, referenceTs - parsedMs)
  const totalMinutes = Math.floor(diffMs / 60000)
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60

  let deltaLabel
  if (diffMs === 0) {
    deltaLabel = 'rilevazione più recente'
  } else if (hours === 0) {
    deltaLabel = `-${minutes} min rispetto alla più recente`
  } else {
    deltaLabel = `-${hours}h ${minutes}m rispetto alla più recente`
  }

  return {
    formatted,
    deltaLabel,
    isStale: diffMs > MEASUREMENTS_EXPIRING_MS,
  }
}

export default function StationDetailCard({
  station,
  referenceTs = null,
  showHealthScore = false,
  riskEntry = null,
  riskLoading = false,
  riskError = null,
  isAdmin = false,
}) {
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

  const displayName = getStationDisplayName(station)
  const pollutants = getMeasurementPollutants(station)
  const measurementCoords = getMeasurementCoords(station)
  const measurementTs = getMeasurementTimestamp(station)
  const env = station.latestMeasurement?.environment ?? {}
  const ewmaState = station.device?.ewmaState

  const hasValidScore = showHealthScore && riskEntry?.score != null && Number.isFinite(Number(riskEntry.score))
  const riskScore = hasValidScore ? Number(riskEntry.score) : null
  const riskBadge = hasValidScore ? classifyRiskScore(riskScore) : null
  const dalysEntries = Object.entries(riskEntry?.dalys || {}).filter(([, val]) => val != null)
  const lastSeenInfo = isAdmin ? formatLastSeen(measurementTs, referenceTs) : null

  return (
    <div className="bg-surface border border-line rounded-[var(--radius-xl2)] p-5 shadow-[var(--shadow-card)] space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-3">
            Postazione di monitoraggio
          </span>
          <h3 className="text-base font-bold text-ink">{displayName}</h3>
        </div>
      </div>

      {isAdmin && lastSeenInfo && (
        <div
          className={`p-3 rounded-xl border text-xs space-y-1 ${
            lastSeenInfo.isStale
              ? 'bg-warning-soft/20 border-warning/40 text-ink'
              : 'bg-bg-soft border-line-2 text-ink-2'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
              <Clock size={14} className="text-primary shrink-0" />
              Ultima misurazione
            </span>
            <span
              className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${
                lastSeenInfo.isStale
                  ? 'bg-warning-soft/30 text-ink border-warning/50'
                  : 'bg-success-soft text-success border-success/25'
              }`}
            >
              {lastSeenInfo.deltaLabel}
            </span>
          </div>
          <p className="text-[11px] text-ink-2">{lastSeenInfo.formatted}</p>
          {lastSeenInfo.isStale && (
            <p className="text-[11px] font-medium text-ink">
              Postazione non idonea al calcolo IDW/ML (scarto oltre {EXPIRING_LABEL} dalla misura più recente).
            </p>
          )}
        </div>
      )}

      {showHealthScore && (
        <div className="p-3 rounded-xl bg-accent-soft/60 border border-accent/25 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BrainCircuit size={16} className="text-primary" />
              <div>
                <p className="text-[11px] font-semibold text-ink-2">Health Risk Score</p>
                {riskLoading ? (
                  <p className="text-xs font-medium text-ink-2">Calcolo in corso...</p>
                ) : hasValidScore ? (
                  <p className="text-base font-bold text-ink">{riskScore} / 100</p>
                ) : (
                  <p className="text-xs font-medium text-ink-2">
                    {riskError ? 'Servizio ML non disponibile' : 'Dato non idoneo / non aggiornato'}
                  </p>
                )}
              </div>
            </div>
            {riskBadge && (
              <span className={`text-[11px] font-semibold px-2 py-0.5 rounded border ${riskBadge.badgeClass}`}>
                {riskBadge.label}
              </span>
            )}
          </div>

          {isAdmin && dalysEntries.length > 0 && (
            <div className="pt-2 border-t border-accent/20 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-ink-2">
              {dalysEntries.map(([key, val]) => {
                const label = POLLUTANT_META[key]?.label ?? key.toUpperCase()
                const pct =
                  riskEntry.totalDaly > 0
                    ? Math.round((Number(val) / Number(riskEntry.totalDaly)) * 100)
                    : null
                return (
                  <span key={key}>
                    <strong className="text-ink">{label}:</strong> {Number(val).toFixed(3)}
                    {pct != null ? ` (${pct}%)` : ''}
                  </span>
                )
              })}
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-2 gap-2.5">
        {POLLUTANTS.map((key) => {
          const rawVal = pollutants?.[key]
          const hasVal = rawVal !== null && rawVal !== undefined && rawVal !== ''
          const val = hasVal ? rawVal : '--'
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
                {hasVal && (
                  <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${badge.badgeClass}`}>
                    {badge.label}
                  </span>
                )}
              </div>
              <div className="flex items-baseline justify-between">
                <span className="text-sm font-bold text-ink">
                  {val} <span className="text-[11px] font-normal text-ink-2">{meta.unit}</span>
                </span>
                <span className="text-[10px] text-ink-3">rif. {meta.whoLimit}</span>
              </div>
              {!meta.usedForRisk && (
                <span className="text-[10px] text-ink-3" title={NOT_USED_FOR_RISK_NOTE}>
                  Non usato per il rischio
                </span>
              )}
            </div>
          )
        })}
      </div>

      <div className="pt-3 border-t border-line-2 flex flex-wrap items-center justify-between gap-3 text-xs text-ink-2">
        <span className="inline-flex items-center gap-1">
          <Thermometer size={14} className="text-primary" />
          {env?.temperature ?? '--'} °C
        </span>
        <span className="inline-flex items-center gap-1">
          <Droplets size={14} className="text-accent" />
          {env?.humidity ?? '--'}% UR
        </span>
        <span className="inline-flex items-center gap-1">
          <MapPin size={14} className="text-ink-3" />
          {measurementCoords?.lat?.toFixed(4)}, {measurementCoords?.lon?.toFixed(4)}
        </span>
        {isAdmin && (
          <span className="inline-flex items-center gap-1">
            <Gauge size={14} className="text-ink-3" />
            EWMA: {ewmaState}
          </span>
        )}
      </div>
    </div>
  )
}