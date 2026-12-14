import { useCallback, useEffect, useState } from 'react'
import axiosInstance from '../services/axiosInstance'
import { ENDPOINTS } from '../constants/endpoints'
import { getMeasurementDisplayName, resolveStationName } from '../utils/stationIdentity'

function extractMeasurementsList(data) {
  if (Array.isArray(data)) return data
  return []
}

function normalizeCoord(lat, lon) {
  if (lat == null || lon == null) return null
  const numLat = Number(lat)
  const numLon = Number(lon)
  if (!Number.isFinite(numLat) || !Number.isFinite(numLon)) return null
  return { lat: numLat, lon: numLon }
}

function buildStationViewModel(item, labelsMap = {}, sensorsList = [], ewmaDevices = {}) {
  const sensorById = new Map(
    (Array.isArray(sensorsList) ? sensorsList : []).map((s) => [s.device_id, s])
  )

  const deviceId = item.device_id
  const meta = sensorById.get(deviceId) || {}
  const ewma = ewmaDevices[deviceId] || {}

  const rawStatus = String(meta.status || 'DOWN').toUpperCase()
  const status = rawStatus === 'DOWN' ? 'OFFLINE' : 'ONLINE'

  const currentCoords = normalizeCoord(meta.lat, meta.lon)
  const currentLabel = resolveStationName(meta, labelsMap?.[deviceId])
  const rawSensors = item
  const measurementCoords = normalizeCoord(
    rawSensors?.lat,
    rawSensors?.lon
  )
  const measurementTimestamp =
    rawSensors?.time ?? null

  const pollutants = {
    no2: rawSensors?.no2 ?? null,
    pm25: rawSensors?.pm25 ?? null,
    o3: rawSensors?.o3 ?? null,
    pah: rawSensors?.pah ?? null,
  }

  const environment = {
    temperature: rawSensors?.temperature ?? null,
    humidity: rawSensors?.humidity ?? null,
  }

  // Mostra la label attuale solo se le coordinate coincidono, altrimenti usa il device_id
  // Questo controllo può essere fatto solo per gli admin, gli altri utenti vedono sempre la label
  const hasCurrentCoords = Boolean(currentCoords)
  const displayName = hasCurrentCoords
    ? getMeasurementDisplayName({
        deviceId,
        currentLabel,
        currentCoords,
        measurementCoords,
      })
    : currentLabel || deviceId

  return {
    device_id: deviceId,
    displayName,
    currentLabel,
    device: {
      status,
      currentCoords,
      batteryLevel: meta.battery_level ?? null,
      firmwareVersion: meta.firmware_version ?? null,
      ewmaState: ewma.phase || 'INACTIVE',
      ewmaSamples: ewma.samples_seen ?? 0,
      lastSeen: meta.last_seen ?? null,
    },
    latestMeasurement: {
      timestamp: measurementTimestamp,
      coords: measurementCoords,
      pollutants,
      environment,
    },
  }
}

function buildNetworkStats(sensorsList, stations) {
  if (Array.isArray(sensorsList) && sensorsList.length > 0) {
    const online = sensorsList.filter((s) => {
      const st = String(s.status || '').toUpperCase()
      return st === 'UP'
    }).length
    return {
      total: sensorsList.length,
      online,
      source: 'status',
    }
  }

  const list = Array.isArray(stations) ? stations : []
  return {
    total: list.length,
    online: list.filter((s) => s.device?.status === 'ONLINE').length,
    source: 'measurements',
  }
}

export function useLatestMeasurements(isAuthenticated = false) {
  const [stations, setStations] = useState([])
  const [networkStats, setNetworkStats] = useState({ total: 0, online: 0, source: 'measurements' })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const fetchLatest = useCallback(async () => {
    setLoading(true)
    setError(null)

    try {
      const publicConfig = { skipAuthRedirect: true }

      const [measRes, labelsRes, sensorsRes, ewmaRes] = await Promise.all([
        axiosInstance.get(ENDPOINTS.data.measurementsLatest, publicConfig),
        axiosInstance.get(ENDPOINTS.sensors.labels, publicConfig).catch(() => ({ data: { labels: {} } })),
        isAuthenticated
          ? axiosInstance.get(ENDPOINTS.sensors.list).catch(() => ({ data: { sensors: [] } }))
          : Promise.resolve({ data: { sensors: [] } }),
        isAuthenticated
          ? axiosInstance.get(ENDPOINTS.anomalies.status).catch(() => ({ data: { devices: {} } }))
          : Promise.resolve({ data: { devices: {} } }),
      ])

      const rawMeasurements = extractMeasurementsList(measRes?.data)
      const labelsMap =
        labelsRes?.data?.labels && typeof labelsRes.data.labels === 'object'
          ? labelsRes.data.labels
          : {}
      const sensorsList = Array.isArray(sensorsRes?.data?.sensors) ? sensorsRes.data.sensors : []
      const ewmaDevices = ewmaRes?.data?.devices || {}

      const merged = rawMeasurements
        .filter((item) => item && typeof item === 'object' && item.device_id)
        .map((item) => buildStationViewModel(item, labelsMap, sensorsList, ewmaDevices))

      setStations(merged)
      setNetworkStats(buildNetworkStats(sensorsList, merged))
    } catch (err) {
      const msg =
        err?.response?.data?.detail ||
        err?.message ||
        'Errore nel caricamento delle ultime misurazioni'
      setError(msg)
      setStations([])
      setNetworkStats({ total: 0, online: 0, source: 'measurements' })
    } finally {
      setLoading(false)
    }
  }, [isAuthenticated])

  useEffect(() => {
    fetchLatest()
  }, [fetchLatest])

  return {
    stations,
    networkStats,
    loading,
    error,
    refresh: fetchLatest,
  }
}