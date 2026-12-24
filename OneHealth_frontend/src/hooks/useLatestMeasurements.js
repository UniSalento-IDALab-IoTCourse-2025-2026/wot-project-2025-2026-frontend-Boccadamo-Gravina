import { useCallback, useEffect, useState } from 'react'
import axiosInstance from '../services/axiosInstance'
import { ENDPOINTS } from '../constants/endpoints'
import { resolveStationName } from '../utils/stationIdentity'
import { normalizeCoords } from '../utils/normalizers'
function extractMeasurementsList(data) {
  return Array.isArray(data) ? data : []
}

function buildPublicStationViewModel(item, labelsMap = {}) {
  const deviceId = item.device_id
  const currentLabel = resolveStationName(null, labelsMap?.[deviceId] || deviceId)
  const measurementCoords = normalizeCoords(item?.lat, item?.lon)

  return {
    device_id: deviceId,
    displayName: currentLabel || deviceId,
    currentLabel,
    device: null, // Popolato solo per ADMIN tramite useSensorStatus in Home
    latestMeasurement: {
      timestamp: item?.time ?? null,
      coords: measurementCoords,
      pollutants: {
        no2: item?.no2 ?? null,
        pm25: item?.pm25 ?? null,
        o3: item?.o3 ?? null, // già in ppb
        pah: item?.pah ?? null,
      },
      environment: {
        temperature: item?.temperature ?? null,
        humidity: item?.humidity ?? null,
      },
    },
  }
}

export function useLatestMeasurements() {
  const [stations, setStations] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const fetchLatest = useCallback(async () => {
    setLoading(true)
    setError(null)

    try {
      const publicConfig = { skipAuthRedirect: true }

      const [measRes, labelsRes] = await Promise.all([
        axiosInstance.get(ENDPOINTS.data.measurementsLatest, publicConfig),
        axiosInstance
          .get(ENDPOINTS.sensors.labels, publicConfig)
          .catch(() => ({ data: { labels: {} } })),
      ])

      const rawMeasurements = extractMeasurementsList(measRes?.data)
      const labelsMap =
        labelsRes?.data?.labels && typeof labelsRes.data.labels === 'object'
          ? labelsRes.data.labels
          : {}
      // Smartbox disabilitate dall'admin: escluse da mappe, rischio e What-If.
      // Solo la vista: il backend continua a ricevere e salvare i loro dati.
      const disabledIds = new Set(
        Array.isArray(labelsRes?.data?.disabled) ? labelsRes.data.disabled : []
      )

      const merged = rawMeasurements
        .filter((item) => item && typeof item === 'object' && item.device_id)
        .filter((item) => !disabledIds.has(item.device_id))
        .map((item) => buildPublicStationViewModel(item, labelsMap))

      setStations(merged)
    } catch (err) {
      const msg =
        err?.response?.data?.detail ||
        err?.message ||
        'Errore nel caricamento delle ultime misurazioni'
      setError(msg)
      setStations([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchLatest()
  }, [fetchLatest])

  return {
    stations,
    loading,
    error,
    refresh: fetchLatest,
  }
}