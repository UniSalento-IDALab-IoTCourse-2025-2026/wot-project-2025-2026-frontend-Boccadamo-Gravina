/**
 * Calcola il valore interpolato IDW (Inverse Distance Weighting) in un punto (lat, lon)
 * a partire da stazioni georeferenziate che espongono `value`.
 */
export function interpolateIdwAtPoint(lat, lon, points, power = 2, maxRadiusKm = 12) {
  if (!Array.isArray(points) || points.length === 0) return null

  let weightedSum = 0
  let weightTotal = 0

  for (const p of points) {
    if (p.lat == null || p.lon == null || p.value == null || Number.isNaN(Number(p.value))) {
      continue
    }

    const dLat = (lat - p.lat) * 111.32
    const dLon = (lon - p.lon) * 111.32 * Math.cos((lat * Math.PI) / 180)
    const distKm = Math.hypot(dLat, dLon)

    if (distKm > maxRadiusKm) continue

    if (distKm < 0.02) {
      return Number(p.value)
    }

    const w = 1 / Math.pow(distKm, power)
    weightedSum += w * Number(p.value)
    weightTotal += w
  }

  if (weightTotal === 0) return null
  return weightedSum / weightTotal
}