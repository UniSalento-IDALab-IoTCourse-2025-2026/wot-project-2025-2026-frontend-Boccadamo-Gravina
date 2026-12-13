import { useCallback, useMemo, useRef } from 'react'
import { POLLUTANT_META, POLLUTANTS } from '../../constants/pollutants'
import { classifyRatio, getPollutantRatio, getStationDisplayName } from '../../utils/airQualityScale'
import {
  getMeasurementCoords,
  getReferenceTimestamp,
  isStationEligibleForPollutant,
  parseValidPollutant,
} from '../../hooks/useHealthRisk'
import { useLeafletIdwMap } from '../../hooks/useLeafletIdwMap'

const LEGEND_ITEMS = [
  { dotClass: 'bg-success', label: 'Buona (< 0.65×)' },
  { dotClass: 'bg-warning', label: 'Moderata (0.65×–1.0×)' },
  { dotClass: 'bg-danger-soft', label: 'Elevata (1.0×–1.5×)' },
  { dotClass: 'bg-danger', label: 'Critica (> 1.5×)' },
]

export default function LecceAirQualityMap({
  stations,
  selectedPollutant,
  onSelectPollutant,
  selectedStationId,
  onSelectStation,
  isAdmin = false,
}) {
  const containerRef = useRef(null)

  const activePollutant = POLLUTANTS.includes(selectedPollutant) ? selectedPollutant : 'pm25'
  const activeMeta = POLLUTANT_META[activePollutant]

  const getStationValue = useCallback(
    (station) => parseValidPollutant(station.sensors?.[activePollutant]),
    [activePollutant]
  )

  const checkPollutantEligible = useCallback(
    (station, referenceTs) =>
      isStationEligibleForPollutant(station, activePollutant, referenceTs),
    [activePollutant]
  )

  const getIdwColor = useCallback(
    (val) => {
      if (val == null) return null
      return classifyRatio(getPollutantRatio(activePollutant, val)).rgba
    },
    [activePollutant]
  )

  const getMarkerPresentation = useCallback(
    (station, { eligible, hasVal, value }) => {
      const displayName = getStationDisplayName(station)
      const isActive = eligible && hasVal
      const ratio = hasVal ? getPollutantRatio(activePollutant, value) : 0
      const statusInfo = classifyRatio(ratio)

      const tooltipBody = isActive
        ? `${activeMeta.label}: <strong>${value} ${activeMeta.unit}</strong> (rapporto soglia: <strong>${ratio.toFixed(2)}×</strong>)`
        : hasVal
          ? `Ultima rilevazione ${activeMeta.label}: <strong>${value} ${activeMeta.unit}</strong> <em>(esclusa da IDW: dato &gt; 3h)</em>`
          : `Sensore ${activeMeta.label} assente o non valido (esclusa da IDW)`

      return {
        isActive,
        fillColor: statusInfo.hex,
        tooltipHtml: `<strong>${displayName}</strong><br/>${tooltipBody}`,
      }
    },
    [activePollutant, activeMeta]
  )

  useLeafletIdwMap({
    containerRef,
    stations,
    selectedStationId,
    onSelectStation,
    isAdmin,
    getStationValue,
    getIdwColor,
    getMarkerPresentation,
    isStationEligibleFn: checkPollutantEligible,
  })

  const mappedCount = useMemo(() => {
    const list = Array.isArray(stations) ? stations : []
    const referenceTs = getReferenceTimestamp(list)

    return list.filter((s) => {
      if (!getMeasurementCoords(s)) return false
      if (isAdmin) return true
      return isStationEligibleForPollutant(s, activePollutant, referenceTs)
    }).length
  }, [stations, isAdmin, activePollutant])

  return (
    <div className="bg-surface border border-line rounded-[var(--radius-xl2)] shadow-[var(--shadow-card)] overflow-hidden">
      <div className="p-4 border-b border-line-2 flex flex-wrap items-center justify-between gap-3 bg-bg-soft/60">
        <div>
          <h2 className="text-base font-bold text-ink">
            Mappa Inquinanti Urbani
          </h2>
          <p className="text-xs text-ink-2">
            Seleziona un inquinante per visualizzare la distribuzione interpolata. Clicca su una stazione per i dettagli.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {POLLUTANTS.map((key) => {
            const active = activePollutant === key
            return (
              <button
                key={key}
                type="button"
                onClick={() => onSelectPollutant(key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-primary text-surface'
                    : 'bg-surface text-ink-2 border border-line hover:text-ink'
                }`}
              >
                {POLLUTANT_META[key].label}
              </button>
            )
          })}
        </div>
      </div>

      <div ref={containerRef} className="h-[410px] w-full z-0" />

      <div className="border-t border-line-2 bg-bg-soft divide-y divide-line-2 text-xs text-ink-2">
        <div>
          <div className="px-4 py-2 font-semibold text-ink">
            Rapporto concentrazione misurata / soglia di riferimento: (rif. {activeMeta.label}: {activeMeta.whoLimit} {activeMeta.unit})
          </div>

          <div className="px-4 py-2.5 flex flex-wrap items-center gap-x-4 gap-y-2">
            {LEGEND_ITEMS.map((item) => (
              <span key={item.label} className="inline-flex items-center gap-1.5">
                <span className={`w-3 h-3 rounded-full ${item.dotClass} inline-block shrink-0`} />
                {item.label}
              </span>
            ))}
          </div>
        </div>

        <div className="px-4 py-2 text-ink-3">
          Stazioni mappate: <strong className="text-ink-2">{mappedCount}</strong>
        </div>
      </div>
    </div>
  )
}