import { useCallback, useEffect, useMemo, useState } from 'react'
import axiosInstance from '../services/axiosInstance'
import { ENDPOINTS } from '../constants/endpoints'
import { RISK_POLLUTANTS } from '../constants/pollutants'
import {
  getEligibleStations,
  getMeasurementPollutants,
  parseValidPollutant,
} from '../utils/measurementRules'

export const DEFAULT_DALY_CAP = 1500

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
        // Solo gli inquinanti di RISK_POLLUTANTS (O₃ in ppb, come nel training): il PAH
        // non viene inviato, quindi il servizio ML non calcola DALY per lui
        items: eligibleStations.map((st) => {
          const pollutants = getMeasurementPollutants(st)
          return {
            station_id: st.device_id,
            ...Object.fromEntries(
              RISK_POLLUTANTS.map((key) => [key, parseValidPollutant(pollutants?.[key])])
            ),
          }
        }),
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