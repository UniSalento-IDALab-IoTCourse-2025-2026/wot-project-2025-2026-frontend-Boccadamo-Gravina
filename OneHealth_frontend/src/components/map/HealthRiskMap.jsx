import { useCallback, useRef } from 'react'
import { BrainCircuit } from 'lucide-react'
import { classifyRiskScore, getStationDisplayName } from '../../utils/airQualityScale'
import { getMeasurementPollutants, EXPIRING_LABEL } from '../../utils/measurementRules'
import { useLeafletIdwMap } from '../../hooks/useLeafletIdwMap'

const LEGEND_ITEMS = [
  { dotClass: 'bg-success', label: 'Basso (< 35)' },
  { dotClass: 'bg-warning', label: 'Moderato (35–59)' },
  { dotClass: 'bg-danger-soft', label: 'Elevato (60–79)' },
  { dotClass: 'bg-danger', label: 'Critico (≥ 80)' },
]

export default function HealthRiskMap({
  stations,
  scoresByStation = {},
  loading = false,
  error = null,
  selectedStationId,
  onSelectStation,
  isAdmin = false,
}) {
  const containerRef = useRef(null)

  const getStationValue = useCallback(
    (station) => {
      if (!getMeasurementPollutants(station)) return null
      return scoresByStation[station.device_id]?.score ?? null
    },
    [scoresByStation]
  )

  const getIdwColor = useCallback((val) => {
    if (val == null) return null
    return classifyRiskScore(val).rgba
  }, [])

  const getMarkerPresentation = useCallback((station, { eligible, hasVal, value }) => {
    const displayName = getStationDisplayName(station)
    const isActive = eligible && hasVal
    const info = classifyRiskScore(value ?? 0)

    const tooltipBody = isActive
      ? `Health Risk Score: <strong>${value}/100</strong> (${info.label})`
      : `Esclusa da mappa IDW (dato &gt; ${EXPIRING_LABEL} o sensori incompleti)`

    return {
      isActive,
      fillColor: info.hex,
      tooltipHtml: `<strong>${displayName}</strong><br/>${tooltipBody}`,
    }
  }, [])

  useLeafletIdwMap({
    containerRef,
    stations,
    selectedStationId,
    onSelectStation,
    isAdmin,
    getStationValue,
    getIdwColor,
    getMarkerPresentation,
  })

  return (
    <div className="bg-surface border border-line rounded-[var(--radius-xl2)] shadow-[var(--shadow-card)] overflow-hidden">
      <div className="p-4 border-b border-line-2 flex flex-wrap items-center justify-between gap-3 bg-bg-soft/60">
        <div>
          <div className="flex items-center gap-2">
            <BrainCircuit size={17} className="text-primary" />
            <h2 className="text-base font-bold text-ink">
              Mappa Health Risk Score
            </h2>
          </div>
          <p className="text-xs text-ink-2">
            Inferenza puntuale per stazione (0–100) seguita da interpolazione spaziale
          </p>
        </div>
        {loading && (
          <span className="text-xs font-medium text-ink-2">Calcolo ML in corso...</span>
        )}
        {!loading && error && (
          <span className="text-xs font-medium text-danger">{error}</span>
        )}
      </div>

      <div ref={containerRef} className="h-[340px] w-full z-0" />

      <div className="px-4 py-3 border-t border-line-2 bg-bg-soft flex flex-wrap items-center gap-4 text-xs text-ink-2">
        {LEGEND_ITEMS.map((item) => (
          <span key={item.label} className="inline-flex items-center gap-1.5">
            <span className={`w-3 h-3 rounded-full ${item.dotClass} inline-block`} />
            {item.label}
          </span>
        ))}
      </div>
    </div>
  )
}