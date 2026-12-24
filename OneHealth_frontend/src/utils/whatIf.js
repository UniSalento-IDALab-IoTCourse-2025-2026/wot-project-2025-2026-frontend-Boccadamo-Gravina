import { POLLUTANTS, RISK_POLLUTANTS } from '../constants/pollutants'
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

// Variazioni effettive di un intervento al centro (negativa = riduzione), già scalate per l'intensità
export function getInterventionChanges(intervention) {
  const type = INTERVENTION_TYPES_BY_ID[intervention.typeId]
  const base = type?.editable ? intervention.changes : type?.changes
  const intensity = Math.min(1, Math.max(0, Number(intervention.intensity ?? 1)))
  const out = {}
  for (const key of POLLUTANTS) {
    const c = Number(base?.[key] ?? 0)
    out[key] = Math.max(-1, c) * intensity
  }
  return out
}

/**
 * Fattore moltiplicativo per inquinante in un punto: prodotto di (1 + c·w) su tutti gli interventi.
 * Combinando in modo moltiplicativo le riduzioni non portano mai la concentrazione sotto zero.
 */
export function computeFactorsAt(coords, interventions) {
  const factors = Object.fromEntries(POLLUTANTS.map((k) => [k, 1]))
  const influences = []

  for (const iv of interventions) {
    const w = gaussianWeight(distanceKm(coords.lat, coords.lon, iv.lat, iv.lon), iv.radiusKm)
    if (w < 1e-4) continue
    influences.push({ id: iv.id, weight: w })
    const changes = getInterventionChanges(iv)
    for (const key of POLLUTANTS) {
      factors[key] *= Math.max(0, 1 + changes[key] * w)
    }
  }

  return { factors, influences }
}

/**
 * Per ogni stazione (con coordinate valide, misura recente e almeno un inquinante valido)
 * calcola i valori prima e dopo gli interventi (anche per il PAH, che ha la sua mappa).
 * `riskEligible` = validi tutti gli inquinanti di RISK_POLLUTANTS, requisito per entrare
 * nel calcolo ML del rischio; `missingRiskPollutants` dice quali mancano.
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
    const missingPollutants = POLLUTANTS.filter((key) => baseline[key] == null)
    const missingRiskPollutants = RISK_POLLUTANTS.filter((key) => baseline[key] == null)

    return {
      device_id: st.device_id,
      station: st,
      coords,
      baseline,
      scenario,
      factors,
      influences,
      isInfluenced: maxWeight >= INFLUENCE_THRESHOLD,
      missingPollutants,
      missingRiskPollutants,
      riskEligible: missingRiskPollutants.length === 0,
    }
  })
}

/**
 * Composizione dei DALY per inquinante (quota % del totale) per una o più voci di rischio
 * ({ totalDaly, dalys }). Con più voci somma i DALY, così si ottiene la composizione della rete.
 */
export function buildDalyBreakdown(entries) {
  const totals = Object.fromEntries(RISK_POLLUTANTS.map((k) => [k, 0]))
  let total = 0
  for (const e of entries) {
    for (const key of RISK_POLLUTANTS) {
      const v = Number(e?.dalys?.[key])
      if (Number.isFinite(v)) {
        totals[key] += v
        total += v
      }
    }
  }
  return {
    total,
    items: RISK_POLLUTANTS.map((key) => ({
      key,
      daly: totals[key],
      share: total > 0 ? (totals[key] / total) * 100 : 0,
    })),
  }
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
    stationsRiskEligible: rows.filter((r) => r.riskEligible).length,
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
