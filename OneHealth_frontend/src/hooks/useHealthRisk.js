import { useCallback, useEffect, useMemo, useState } from 'react'
import axiosInstance from '../services/axiosInstance'
import { ENDPOINTS } from '../constants/endpoints'
import { POLLUTANTS } from '../constants/pollutants'

export const THREE_HOURS_MS = 3 * 60 * 60 * 1000
const DEFAULT_DALY_CAP = 2500

export function getMeasurementCoords(station) {
  const lat = station?.sensors?.lat
  const lon = station?.sensors?.lon
  if (lat == null || lon == null) return null
  return { lat, lon }
}

export function getReferenceTimestamp(stations) {
  const timestamps = (Array.isArray(stations) ? stations : [])
    .filter((s) => getMeasurementCoords(s) !== null)
    .map((s) => Date.parse(s.sensors.time))
    .filter((ts) => Number.isFinite(ts))

  return timestamps.length > 0 ? Math.max(...timestamps) : null
}

export function parseValidPollutant(raw) {
  if (raw === null || raw === undefined || raw === '') return null
  const num = Number(raw)
  return Number.isFinite(num) && num >= 0 ? num : null
}

function hasValidGeoAndFreshness(station, referenceTs, maxAgeMs = THREE_HOURS_MS) {
  if (!station || !getMeasurementCoords(station)) {
    return false
  }

  const ts = Date.parse(station.last_seen ?? station.sensors?.time)
  if (referenceTs != null && Number.isFinite(ts) && referenceTs - ts > maxAgeMs) {
    return false
  }

  return true
}

export function isStationEligibleForPollutant(
  station,
  pollutantKey,
  referenceTs,
  maxAgeMs = THREE_HOURS_MS
) {
  if (!hasValidGeoAndFreshness(station, referenceTs, maxAgeMs)) {
    return false
  }
  return parseValidPollutant(station.sensors?.[pollutantKey]) !== null
}

export function isStationEligible(
  station,
  referenceTs,
  maxAgeMs = THREE_HOURS_MS
) {
  if (!hasValidGeoAndFreshness(station, referenceTs, maxAgeMs)) {
    return false
  }

  return POLLUTANTS.every(
    (key) => parseValidPollutant(station.sensors?.[key]) !== null
  )
}

export function getEligibleStations(stations, maxAgeMs = THREE_HOURS_MS) {
  const list = Array.isArray(stations) ? stations : []
  const referenceTs = getReferenceTimestamp(list)
  return list.filter((s) => isStationEligible(s, referenceTs, maxAgeMs))
}

export function normalizeDalyToScore(totalDaly, dalyCap = DEFAULT_DALY_CAP) {
  const val = Number(totalDaly)
  if (!Number.isFinite(val) || val <= 0) return 0
  const ratio = val / Math.max(dalyCap, 1e-9)
  return Math.min(100, Math.round(ratio * 1000) / 10)
}

export function useHealthRisk(stations, enabled = true, dalyCap = DEFAULT_DALY_CAP) {
  const [scoresByStation, setScoresByStation] = useState({})
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const eligibleStations = useMemo(() => getEligibleStations(stations), [stations])

  const fetchScores = useCallback(async () => {
    if (!enabled || eligibleStations.length === 0) {
      setScoresByStation({})
      return
    }

    setLoading(true)
    setError(null)

    try {
      const payload = {
        items: eligibleStations.map((st) => ({
          station_id: st.device_id,
          pm25: parseValidPollutant(st.sensors?.pm25),
          no2: parseValidPollutant(st.sensors?.no2),
          o3: parseValidPollutant(st.sensors?.o3),
          pah: parseValidPollutant(st.sensors?.pah),
        })),
      }

      const { data } = await axiosInstance.post(ENDPOINTS.ml.healthRiskBatch, payload)
      const nextMap = {}

      for (const item of data?.results || []) {
        if (!item.station_id) continue
        nextMap[item.station_id] = {
          score: normalizeDalyToScore(item.total_daly, dalyCap),
          totalDaly: item.total_daly,
          dalys: item.dalys || {},
        }
      }

      setScoresByStation(nextMap)
    } catch (err) {
      setError(err?.response?.data?.detail || err.message || 'Errore calcolo Health Risk Score')
    } finally {
      setLoading(false)
    }
  }, [enabled, eligibleStations, dalyCap])

  useEffect(() => {
    fetchScores()
  }, [fetchScores])

  return {
    scoresByStation,
    eligibleStations,
    loading,
    error,
    refresh: fetchScores,
  }
}