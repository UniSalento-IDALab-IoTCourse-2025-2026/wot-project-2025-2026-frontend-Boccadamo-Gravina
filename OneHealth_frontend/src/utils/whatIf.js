import { POLLUTANTS } from '../constants/pollutants'
import { INFLUENCE_THRESHOLD, INTERVENTION_TYPES_BY_ID } from '../constants/interventions'
import { getMeasurementCoords, getMeasurementPollutants, parseValidPollutant } from './measurementRules'

const KM_PER_DEG = 111.32

// Distanza approssimata (equirettangolare, come in utils/idw.js): sufficiente su scala urbana
export function distanceKm(lat1, lon1, lat2, lon2) {
  const dLat = (lat1 - lat2) * KM_PER_DEG
  const dLon = (lon1 - lon2) * KM_PER_DEG * Math.cos((lat1 * Math.PI) / 180)
  return Math.hypot(dLat, dLon)
}

// Peso gaussiano: 1 al centro, ~0.61 a 1σ, ~0.14 a 2σ, ~0.01 a 3σ
export function gaussianWeight(distKm, sigmaKm) {
  if (!(sigmaKm > 0)) return 0
  return Math.exp(-(distKm * distKm) / (2 * sigmaKm * sigmaKm))
}

// Riduzioni effettive (0–1) di un intervento al centro, già scalate per l'intensità
export function getInterventionReductions(intervention) {
  const type = INTERVENTION_TYPES_BY_ID[intervention.typeId]
  const base = type?.editable ? intervention.reductions : type?.reductions
  const intensity = Math.min(1, Math.max(0, Number(intervention.intensity ?? 1)))
  const out = {}
  for (const key of POLLUTANTS) {
    const r = Number(base?.[key] ?? 0)
    out[key] = Math.min(1, Math.max(0, r)) * intensity
  }
  return out
}

/**
 * Fattore residuo per inquinante in un punto: prodotto di (1 − r·w) su tutti gli interventi.
 * Combinando in modo moltiplicativo la riduzione totale non supera mai il 100%.
 */
export function computeFactorsAt(coords, interventions) {
  const factors = Object.fromEntries(POLLUTANTS.map((k) => [k, 1]))
  const influences = []

  for (const iv of interventions) {
    const w = gaussianWeight(distanceKm(coords.lat, coords.lon, iv.lat, iv.lon), iv.radiusKm)
    if (w < 1e-4) continue
    influences.push({ id: iv.id, weight: w })
    const reductions = getInterventionReductions(iv)
    for (const key of POLLUTANTS) {
      factors[key] *= 1 - reductions[key] * w
    }
  }

  return { factors, influences }
}

/**
 * Per ogni stazione (già idonea, con coordinate e 4 inquinanti validi) calcola
 * i valori prima e dopo gli interventi.
 */
export function buildScenarioRows(stations, interventions) {
  return stations.map((st) => {
    const coords = getMeasurementCoords(st)
    const raw = getMeasurementPollutants(st)
    const baseline = {}
    const scenario = {}
    const { factors, influences } = computeFactorsAt(coords, interventions)

    for (const key of POLLUTANTS) {
      const val = parseValidPollutant(raw?.[key])
      baseline[key] = val
      scenario[key] = val == null ? null : Math.round(val * factors[key] * 1000) / 1000
    }

    const maxWeight = influences.reduce((m, i) => Math.max(m, i.weight), 0)

    return {
      device_id: st.device_id,
      station: st,
      coords,
      baseline,
      scenario,
      factors,
      influences,
      isInfluenced: maxWeight >= INFLUENCE_THRESHOLD,
    }
  })
}

// Variazione percentuale (dopo − prima) / prima; null se non calcolabile
export function percentChange(before, after) {
  const b = Number(before)
  const a = Number(after)
  if (!Number.isFinite(b) || !Number.isFinite(a)) return null
  if (b === 0) return a === 0 ? 0 : null
  return ((a - b) / b) * 100
}

export function formatPct(pct) {
  if (pct == null || !Number.isFinite(pct)) return '--'
  const sign = pct > 0 ? '+' : ''
  return `${sign}${pct.toFixed(1)}%`
}

function mean(values) {
  const valid = values.filter((v) => Number.isFinite(v))
  if (valid.length === 0) return null
  return valid.reduce((s, v) => s + v, 0) / valid.length
}

/**
 * KPI aggregati della simulazione.
 * `risk` = { [device_id]: { baseline: {score,totalDaly,dalys}, scenario: {...} } }
 */
export function summarizeScenario(rows, risk, classify) {
  const withRisk = rows.filter((r) => risk?.[r.device_id])

  const baselineScores = withRisk.map((r) => risk[r.device_id].baseline.score)
  const scenarioScores = withRisk.map((r) => risk[r.device_id].scenario.score)
  const baselineDaly = withRisk.reduce((s, r) => s + Number(risk[r.device_id].baseline.totalDaly || 0), 0)
  const scenarioDaly = withRisk.reduce((s, r) => s + Number(risk[r.device_id].scenario.totalDaly || 0), 0)

  let improvedClass = 0
  let worsenedClass = 0
  const levels = ['LOW', 'MODERATE', 'HIGH', 'CRITICAL']
  for (const r of withRisk) {
    const before = levels.indexOf(classify(risk[r.device_id].baseline.score).level)
    const after = levels.indexOf(classify(risk[r.device_id].scenario.score).level)
    if (after < before) improvedClass += 1
    if (after > before) worsenedClass += 1
  }

  const pollutants = Object.fromEntries(
    POLLUTANTS.map((key) => {
      const before = mean(rows.map((r) => r.baseline[key]))
      const after = mean(rows.map((r) => r.scenario[key]))
      return [key, { before, after, pct: percentChange(before, after) }]
    })
  )

  return {
    stationsTotal: rows.length,
    stationsInfluenced: rows.filter((r) => r.isInfluenced).length,
    meanScoreBefore: mean(baselineScores),
    meanScoreAfter: mean(scenarioScores),
    totalDalyBefore: withRisk.length ? baselineDaly : null,
    totalDalyAfter: withRisk.length ? scenarioDaly : null,
    dalyPct: withRisk.length ? percentChange(baselineDaly, scenarioDaly) : null,
    improvedClass,
    worsenedClass,
    pollutants,
  }
}
