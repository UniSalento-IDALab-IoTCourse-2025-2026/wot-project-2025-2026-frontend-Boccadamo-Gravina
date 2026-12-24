import { useEffect, useMemo, useState } from 'react'
import axiosInstance from '../services/axiosInstance'
import { ENDPOINTS } from '../constants/endpoints'
import { RISK_POLLUTANTS } from '../constants/pollutants'
import { normalizeDalyToScore } from './useHealthRisk'
import { buildScenarioRows } from '../utils/whatIf'

const DEBOUNCE_MS = 400
const BASE_SUFFIX = '::baseline'
const SIM_SUFFIX = '::scenario'

function toRiskEntry(item) {
  return {
    score: normalizeDalyToScore(item.total_daly),
    totalDaly: item.total_daly,
    dalys: item.dalys || {},
  }
}

/**
 * Applica gli interventi alle stazioni idonee e chiede al servizio ML i DALY
 * di "prima" e "dopo" in un'unica chiamata batch.
 *
 * Il ricalcolo parte DEBOUNCE_MS dopo l'ultima modifica (es. mentre si trascina uno slider
 * non parte una richiesta per ogni pixel); se nel frattempo ne serve una nuova,
 * quella in corso viene annullata così non può sovrascrivere un risultato più recente.
 */
export function useWhatIfSimulation(stations, interventions) {
  const rows = useMemo(
    () => buildScenarioRows(Array.isArray(stations) ? stations : [], interventions),
    [stations, interventions]
  )

  // `forRows` dice per quale versione delle righe è stato calcolato il risultato:
  // finché non coincide con `rows` la simulazione è in corso (e si mostra il risultato precedente)
  const [result, setResult] = useState({ forRows: null, risk: {}, error: null })

  // Al modello ML vanno solo le stazioni con tutti gli inquinanti di rischio (stessa regola della Home)
  const riskRows = useMemo(() => rows.filter((r) => r.riskEligible), [rows])

  useEffect(() => {
    if (riskRows.length === 0) return undefined

    const controller = new AbortController()

    // Solo gli inquinanti usati per il rischio: il PAH resta fuori dall'inferenza
    const pickRisk = (values) => Object.fromEntries(RISK_POLLUTANTS.map((k) => [k, values[k]]))

    const timer = setTimeout(async () => {
      const items = []
      for (const r of riskRows) {
        items.push({ station_id: `${r.device_id}${BASE_SUFFIX}`, ...pickRisk(r.baseline) })
        items.push({ station_id: `${r.device_id}${SIM_SUFFIX}`, ...pickRisk(r.scenario) })
      }

      try {
        const { data } = await axiosInstance.post(
          ENDPOINTS.ml.healthRiskBatch,
          { items },
          { signal: controller.signal }
        )

        const next = {}
        for (const item of data?.results || []) {
          const id = item.station_id || ''
          const isBase = id.endsWith(BASE_SUFFIX)
          const isSim = id.endsWith(SIM_SUFFIX)
          if (!isBase && !isSim) continue
          const deviceId = id.slice(0, -(isBase ? BASE_SUFFIX : SIM_SUFFIX).length)
          next[deviceId] = next[deviceId] || {}
          next[deviceId][isBase ? 'baseline' : 'scenario'] = toRiskEntry(item)
        }

        // Tiene solo le stazioni con entrambi i risultati
        for (const key of Object.keys(next)) {
          if (!next[key].baseline || !next[key].scenario) delete next[key]
        }

        setResult({ forRows: riskRows, risk: next, error: null })
      } catch (err) {
        if (controller.signal.aborted || err?.code === 'ERR_CANCELED') return
        const message =
          err?.response?.data?.detail || err.message || 'Errore nel calcolo della simulazione'
        setResult((prev) => ({ forRows: riskRows, risk: prev.risk, error: message }))
      }
    }, DEBOUNCE_MS)

    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [riskRows])

  const hasRiskRows = riskRows.length > 0

  return {
    rows,
    risk: hasRiskRows ? result.risk : {},
    loading: hasRiskRows && result.forRows !== riskRows,
    error: hasRiskRows ? result.error : null,
  }
}
