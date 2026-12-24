import { useCallback, useMemo, useRef } from 'react'
import { MousePointerClick } from 'lucide-react'
import { POLLUTANT_META, POLLUTANTS } from '../../constants/pollutants'
import { INTERVENTION_TYPES_BY_ID } from '../../constants/interventions'
import { classifyRatio, classifyRiskScore, getPollutantRatio, getStationDisplayName } from '../../utils/airQualityScale'
import { formatPct, percentChange } from '../../utils/whatIf'
import { useLeafletIdwMap } from '../../hooks/useLeafletIdwMap'

const METRICS = [{ key: 'risk', label: 'Health Risk' }, ...POLLUTANTS.map((k) => ({ key: k, label: POLLUTANT_META[k].label }))]

const VIEWS = [
  { key: 'baseline', label: 'Prima' },
  { key: 'scenario', label: 'Dopo' },
  { key: 'delta', label: 'Differenza' },
]

const RISK_LEGEND = [
  { color: '#2a9d8f', label: 'Basso (< 35)' },
  { color: '#d99b26', label: 'Moderato (35–59)' },
  { color: '#eb6c67', label: 'Elevato (60–79)' },
  { color: '#c94a4a', label: 'Critico (≥ 80)' },
]

const RATIO_LEGEND = [
  { color: '#2a9d8f', label: 'Buona (< 0.65×)' },
  { color: '#d99b26', label: 'Moderata (0.65–1×)' },
  { color: '#eb6c67', label: 'Elevata (1–1.5×)' },
  { color: '#c94a4a', label: 'Critica (> 1.5×)' },
]

const DELTA_LEGEND = [
  { color: 'rgb(16, 185, 129)', label: 'Riduzione' },
  { color: 'rgb(148, 163, 184)', label: 'Invariato (< 0.5%)' },
  { color: 'rgb(244, 63, 94)', label: 'Aumento' },
]

// Il tooltip Leaflet interpreta HTML: il testo scritto dall'utente va reso innocuo
function escapeHtml(text) {
  return String(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

// Scala divergente sulla variazione %: saturazione piena a ±30%
function deltaRgba(pct) {
  if (pct == null || !Number.isFinite(pct)) return null
  if (Math.abs(pct) < 0.5) return 'rgba(148, 163, 184, 0.18)'
  const alpha = 0.15 + Math.min(Math.abs(pct) / 30, 1) * 0.5
  return pct < 0 ? `rgba(16, 185, 129, ${alpha})` : `rgba(244, 63, 94, ${alpha})`
}

function deltaHex(pct) {
  if (pct == null || Math.abs(pct) < 0.5) return '#94a3b8'
  return pct < 0 ? '#10b981' : '#f43f5e'
}

function formatValue(metric, value) {
  if (value == null || !Number.isFinite(Number(value))) return '--'
  if (metric === 'risk') return `${Number(value).toFixed(1)}/100`
  const decimals = metric === 'pah' ? 3 : 1
  return `${Number(value).toFixed(decimals)} ${POLLUTANT_META[metric].unit}`
}

export default function WhatIfMap({
  rows,
  risk,
  interventions,
  selectedInterventionId,
  onSelectIntervention,
  onMapClick,
  selectedStationId,
  onSelectStation,
  metric,
  onMetricChange,
  view,
  onViewChange,
  loading,
}) {
  const containerRef = useRef(null)

  const rowsById = useMemo(() => new Map(rows.map((r) => [r.device_id, r])), [rows])
  const stations = useMemo(() => rows.map((r) => r.station), [rows])

  const getPair = useCallback(
    (station) => {
      const row = rowsById.get(station.device_id)
      if (!row) return { before: null, after: null }
      if (metric === 'risk') {
        const entry = risk?.[station.device_id]
        return { before: entry?.baseline?.score ?? null, after: entry?.scenario?.score ?? null }
      }
      return { before: row.baseline[metric], after: row.scenario[metric] }
    },
    [rowsById, risk, metric]
  )

  // Una stazione entra nell'IDW se ha il dato della metrica scelta: per il rischio servono
  // tutti i sensori di RISK_POLLUTANTS, per un inquinante basta quel sensore
  const isStationEligibleFn = useCallback(
    (station) => {
      const row = rowsById.get(station.device_id)
      if (!row) return false
      return metric === 'risk' ? row.riskEligible : row.baseline[metric] != null
    },
    [rowsById, metric]
  )

  const getStationValue = useCallback(
    (station) => {
      const { before, after } = getPair(station)
      if (view === 'baseline') return before
      if (view === 'scenario') return after
      return percentChange(before, after)
    },
    [getPair, view]
  )

  const getIdwColor = useCallback(
    (val) => {
      if (val == null) return null
      if (view === 'delta') return deltaRgba(val)
      if (metric === 'risk') return classifyRiskScore(val).rgba
      return classifyRatio(getPollutantRatio(metric, val)).rgba
    },
    [metric, view]
  )

  const getMarkerPresentation = useCallback(
    (station, { hasVal, value }) => {
      const { before, after } = getPair(station)
      const row = rowsById.get(station.device_id)
      const metricLabel = METRICS.find((m) => m.key === metric)?.label
      const pct = percentChange(before, after)

      let fillColor
      if (view === 'delta') fillColor = deltaHex(value)
      else if (metric === 'risk') fillColor = classifyRiskScore(value ?? 0).hex
      else fillColor = classifyRatio(getPollutantRatio(metric, value)).hex

      const influence = row?.isInfluenced
        ? 'Coinvolta dagli interventi'
        : '<em>Fuori dall’area degli interventi</em>'

      const missing = row?.missingRiskPollutants?.map((k) => POLLUTANT_META[k].label).join(', ')
      let body
      if (metric === 'risk' && row && !row.riskEligible) {
        body = `<em>Esclusa dal rischio: sensori mancanti (${missing})</em>`
      } else if (metric !== 'risk' && before == null) {
        body = `<em>Sensore ${metricLabel} assente o non valido</em>`
      } else {
        body = `${metricLabel}: ${formatValue(metric, before)} → <strong>${formatValue(metric, after)}</strong> (${formatPct(pct)})`
      }

      return {
        isActive: hasVal,
        fillColor,
        tooltipHtml: `<strong>${getStationDisplayName(station)}</strong><br/>${body}<br/>${influence}`,
      }
    },
    [getPair, rowsById, metric, view]
  )

  const overlays = useMemo(() => {
    const list = []
    for (const iv of interventions) {
      const type = INTERVENTION_TYPES_BY_ID[iv.typeId]
      const color = type?.color || '#f8fafc'
      const isSelected = iv.id === selectedInterventionId
      const radiusM = iv.radiusKm * 1000

      // 2σ: oltre questa distanza l'effetto è < 14% di quello al centro
      list.push({
        key: `${iv.id}-2s`,
        lat: iv.lat,
        lon: iv.lon,
        radiusM: radiusM * 2,
        style: { color, weight: 1, dashArray: '4 6', fill: false, opacity: 0.8 },
      })
      list.push({
        key: `${iv.id}-1s`,
        lat: iv.lat,
        lon: iv.lon,
        radiusM,
        style: { color, weight: isSelected ? 3 : 1.5, fillColor: color, fillOpacity: isSelected ? 0.14 : 0.07 },
      })
      list.push({
        key: `${iv.id}-center`,
        lat: iv.lat,
        lon: iv.lon,
        style: {
          radius: isSelected ? 8 : 6,
          color: '#0f172a',
          weight: 2,
          fillColor: color,
          fillOpacity: 1,
        },
        tooltipHtml:
          `<strong>${type?.label ?? 'Intervento'}</strong>` +
          (iv.description?.trim() ? `<br/><em>${escapeHtml(iv.description.trim())}</em>` : '') +
          `<br/>Raggio ${iv.radiusKm.toFixed(1)} km - intensità ${Math.round(iv.intensity * 100)}%`,
        onClick: () => onSelectIntervention?.(iv.id),
      })
    }
    return list
  }, [interventions, selectedInterventionId, onSelectIntervention])

  useLeafletIdwMap({
    containerRef,
    stations,
    selectedStationId,
    onSelectStation,
    isAdmin: true,
    getStationValue,
    getIdwColor,
    getMarkerPresentation,
    isStationEligibleFn,
    onMapClick,
    overlays,
  })

  const legend = view === 'delta' ? DELTA_LEGEND : metric === 'risk' ? RISK_LEGEND : RATIO_LEGEND

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-[var(--radius-xl2)] overflow-hidden">
      <div className="p-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1">
          {METRICS.map((m) => (
            <button
              key={m.key}
              type="button"
              onClick={() => onMetricChange(m.key)}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                metric === m.key
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-slate-800 text-slate-300 hover:text-white'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="inline-flex rounded-lg bg-slate-800 p-0.5">
          {VIEWS.map((v) => (
            <button
              key={v.key}
              type="button"
              onClick={() => onViewChange(v.key)}
              className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                view === v.key ? 'bg-slate-100 text-slate-900' : 'text-slate-300 hover:text-white'
              }`}
            >
              {v.label}
            </button>
          ))}
        </div>
      </div>

      <div className="relative">
        <div ref={containerRef} className="h-[460px] w-full z-0" />
        <div className="pointer-events-none absolute left-3 bottom-3 z-[400] inline-flex items-center gap-1.5 rounded-lg bg-slate-950/85 px-2.5 py-1.5 text-[11px] text-slate-200">
          <MousePointerClick size={13} className="text-emerald-400" />
          Clicca sulla mappa per piazzare l’intervento selezionato
        </div>
        {loading && (
          <div className="pointer-events-none absolute right-3 top-3 z-[400] rounded-lg bg-slate-950/85 px-2.5 py-1.5 text-[11px] font-medium text-slate-200">
            Calcolo ML in corso...
          </div>
        )}
      </div>

      <div className="px-3 py-2.5 border-t border-slate-800 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-slate-300">
        {legend.map((item) => (
          <span key={item.label} className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ backgroundColor: item.color }} />
            {item.label}
          </span>
        ))}
        <span className="inline-flex items-center gap-1.5 text-slate-400">
          <span className="w-4 border-t border-dashed border-slate-400 inline-block" />
          Cerchio pieno: effetto ~60% - tratteggiato: &lt; 15%
        </span>
      </div>
    </div>
  )
}
