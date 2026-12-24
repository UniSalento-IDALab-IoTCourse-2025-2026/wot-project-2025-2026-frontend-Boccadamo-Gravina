import { POLLUTANTS, RISK_POLLUTANTS } from '../constants/pollutants'
import { normalizeCoords } from './normalizers'

export const MEASUREMENTS_EXPIRING_MS = 3 * 60 * 60 * 1000 // 3 ore di differenza dall'ultima misurazione prima di risultare obsoleta

const totalMinutesExpiring = Math.floor(MEASUREMENTS_EXPIRING_MS / 60000)
const hoursExpiring = Math.floor(totalMinutesExpiring / 60)
const minutesExpiring = totalMinutesExpiring % 60

let labelExpiring
if (hoursExpiring === 0) {
  labelExpiring = `${minutesExpiring}m`
} else {
  labelExpiring = `${hoursExpiring}h ${minutesExpiring}m`
}

export const EXPIRING_LABEL = labelExpiring

export function getMeasurementCoords(station) {
  const lat = station?.latestMeasurement?.coords?.lat
  const lon = station?.latestMeasurement?.coords?.lon
  return normalizeCoords(lat, lon)
}

export function getMeasurementTimestamp(station) {
  return station?.latestMeasurement?.timestamp ?? null
}

export function getMeasurementPollutants(station) {
  return station?.latestMeasurement?.pollutants ?? {}
}

// Restituisce il timestamp più recente tra tutte le misurazioni
export function getReferenceTimestamp(stations) {
  const timestamps = (Array.isArray(stations) ? stations : [])
    .filter((s) => getMeasurementCoords(s) !== null)
    .map((s) => Date.parse(getMeasurementTimestamp(s)))
    .filter((ts) => Number.isFinite(ts))

  return timestamps.length > 0 ? Math.max(...timestamps) : null
}

export function parseValidPollutant(raw) {
  if (raw === null || raw === undefined || raw === '') return null
  const num = Number(raw)
  return Number.isFinite(num) && num >= 0 ? num : null
}

// true se l'ultima misurazione è abbastanza recente e se le coordinate sono valide
function hasValidGeoAndFreshness(station, referenceTs, maxAgeMs = MEASUREMENTS_EXPIRING_MS) {
  if (!station || !getMeasurementCoords(station)) {
    return false
  }

  const ts = Date.parse(getMeasurementTimestamp(station))
  if (referenceTs != null && Number.isFinite(ts) && referenceTs - ts > maxAgeMs) {
    return false
  }

  return true
}

// true se hasValidGeoAndFreshness e se il pollutant indicato è valido
export function isStationEligibleForPollutant(
  station,
  pollutantKey,
  referenceTs,
  maxAgeMs = MEASUREMENTS_EXPIRING_MS
) {
  if (!hasValidGeoAndFreshness(station, referenceTs, maxAgeMs)) {
    return false
  }
  const pollutants = getMeasurementPollutants(station)
  return parseValidPollutant(pollutants?.[pollutantKey]) !== null
}

// true se hasValidGeoAndFreshness e tutti gli inquinanti usati per il rischio sono validi
// (il PAH è misurato ma non serve per l'Health Risk: una stazione senza PAH resta idonea)
export function isStationEligible(
  station,
  referenceTs,
  maxAgeMs = MEASUREMENTS_EXPIRING_MS
) {
  if (!hasValidGeoAndFreshness(station, referenceTs, maxAgeMs)) {
    return false
  }

  const pollutants = getMeasurementPollutants(station)
  return RISK_POLLUTANTS.every(
    (key) => parseValidPollutant(pollutants?.[key]) !== null
  )
}

// restituisce le stazioni con coordinate valide, misura recente e almeno un inquinante valido
// (usata dal What-If: le stazioni incomplete partecipano solo per gli inquinanti che misurano)
export function getStationsWithAnyPollutant(stations, maxAgeMs = MEASUREMENTS_EXPIRING_MS) {
  const list = Array.isArray(stations) ? stations : []
  const referenceTs = getReferenceTimestamp(list)
  return list.filter((s) =>
    POLLUTANTS.some((key) => isStationEligibleForPollutant(s, key, referenceTs, maxAgeMs))
  )
}

// restituisce tutte le stazioni per cui isStationEligible
export function getEligibleStations(stations, maxAgeMs = MEASUREMENTS_EXPIRING_MS) {
  const list = Array.isArray(stations) ? stations : []
  const referenceTs = getReferenceTimestamp(list)
  return list.filter((s) => isStationEligible(s, referenceTs, maxAgeMs))
}