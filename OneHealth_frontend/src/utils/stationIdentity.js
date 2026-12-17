import { normalizeText } from "./normalizers"

const COINCIDENCE_TOLERANCE_METERS = 35

function toValidCoordPair(coords) {
  if (!coords || typeof coords !== 'object') return null
  const lat = Number(coords.lat)
  const lon = Number(coords.lon)
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null
  if (lat === 0 && lon === 0) return null
  return { lat, lon }
}

function distanceMeters(a, b) {
  const p1 = toValidCoordPair(a)
  const p2 = toValidCoordPair(b)
  if (!p1 || !p2) return null

  const dLat = (p1.lat - p2.lat) * 111320
  const meanLatRad = (((p1.lat + p2.lat) / 2) * Math.PI) / 180
  const dLon = (p1.lon - p2.lon) * 111320 * Math.cos(meanLatRad)
  return Math.hypot(dLat, dLon)
}

function areCoordsCoincident(currentCoords, measurementCoords, toleranceMeters = COINCIDENCE_TOLERANCE_METERS) {
  const dist = distanceMeters(currentCoords, measurementCoords)
  if (dist == null) return false
  return dist <= toleranceMeters
}

export function resolveStationName(raw, fallbackLabel = null) {
  if (raw && typeof raw === 'object') {
    return (
      normalizeText(raw.label) ??
      normalizeText(fallbackLabel) ??
      (raw.device_id || 'Postazione')
    )
  }

  return normalizeText(fallbackLabel) ?? 'Postazione'
}

export function getMeasurementDisplayName({
  deviceId,
  currentLabel,
  currentCoords,
  measurementCoords,
}) {
  const cleanLabel = normalizeText(currentLabel)

  if (!cleanLabel) return deviceId
  if (!areCoordsCoincident(currentCoords, measurementCoords)) {
    return deviceId
  }

  return cleanLabel
}