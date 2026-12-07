import { useCallback, useEffect, useState } from 'react'
import axiosInstance from '../services/axiosInstance'
import { ENDPOINTS } from '../constants/endpoints'

function extractMeasurementsList(data) {
  if (Array.isArray(data)) return data
  if (Array.isArray(data?.measurements)) return data.measurements
  if (Array.isArray(data?.items)) return data.items
  if (Array.isArray(data?.results)) return data.results
  if (data && typeof data === 'object') {
    return Object.entries(data).map(([key, val]) => ({
      device_id: val?.device_id || key,
      ...(typeof val === 'object' ? val : {}),
    }))
  }
  return []
}

function mergeStations(measurementsList, sensorsList = [], ewmaDevices = {}) {
  const sensorById = new Map(
    (Array.isArray(sensorsList) ? sensorsList : []).map((s) => [s.device_id, s])
  )

  return (Array.isArray(measurementsList) ? measurementsList : [])
    .filter((item) => item && typeof item === 'object' && item.device_id)
    .map((item) => {
      const deviceId = item.device_id
      const meta = sensorById.get(deviceId) || {}
      const ewma = ewmaDevices[deviceId] || {}

      const rawStatus = String(meta.status || item.status || 'ONLINE').toUpperCase()
      const status = rawStatus === 'DOWN' || rawStatus === 'OFFLINE' ? 'OFFLINE' : 'ONLINE'

      const lat = item.lat ?? meta.lat ?? null
      const lon = item.lon ?? meta.lon ?? null

      const sensors =
        item.sensors && typeof item.sensors === 'object'
          ? item.sensors
          : {
              no2: item.no2 ?? null,
              pm25: item.pm25 ?? null,
              o3: item.o3 ?? null,
              pah: item.pah ?? null,
              temperature: item.temperature ?? null,
              humidity: item.humidity ?? null,
            }

      return {
        device_id: deviceId,
        name: meta.label || meta.station_name || item.label || item.name || deviceId,
        lat,
        lon,
        status,
        battery_level: meta.battery_level ?? item.battery_level ?? null,
        firmware_version: meta.firmware_version ?? item.firmware_version ?? null,
        ewma_state: ewma.phase || meta.ewma_state || 'ACTIVE',
        ewma_samples: ewma.samples_seen ?? meta.ewma_samples ?? 0,
        last_seen: item.time ?? item.timestamp ?? meta.last_seen ?? meta.updated_at ?? null,
        sensors,
      }
    })
}

export function useLatestMeasurements(isAuthenticated = false) {
  const [stations, setStations] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const fetchLatest = useCallback(async () => {
    setLoading(true)
    setError(null)

    try {
      const measConfig = isAuthenticated
        ? {}
        : { skipAuth: true, skipAuthRedirect: true }

      const [measRes, sensorsRes, ewmaRes] = await Promise.all([
        axiosInstance.get(ENDPOINTS.data.telemetryLatest, measConfig),
        isAuthenticated
          ? axiosInstance.get(ENDPOINTS.sensors.list).catch(() => ({ data: { sensors: [] } }))
          : Promise.resolve({ data: { sensors: [] } }),
        isAuthenticated
          ? axiosInstance.get(ENDPOINTS.anomalies.status).catch(() => ({ data: { devices: {} } }))
          : Promise.resolve({ data: { devices: {} } }),
      ])

      const rawMeasurements = extractMeasurementsList(measRes?.data)
      const sensorsList = Array.isArray(sensorsRes?.data?.sensors) ? sensorsRes.data.sensors : []
      const ewmaDevices = ewmaRes?.data?.devices || {}

      setStations(mergeStations(rawMeasurements, sensorsList, ewmaDevices))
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
  }, [isAuthenticated])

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