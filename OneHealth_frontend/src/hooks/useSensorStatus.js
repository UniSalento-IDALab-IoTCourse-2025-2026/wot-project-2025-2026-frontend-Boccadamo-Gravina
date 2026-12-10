import { useCallback, useState } from 'react'
import axiosInstance from '../services/axiosInstance'
import { ENDPOINTS } from '../constants/endpoints'

function normalizeSensorsHealth(rawHealth) {
  if (!rawHealth || typeof rawHealth !== 'object') {
    return { entries: [], overall: 'UNKNOWN' }
  }

  const entries = Object.entries(rawHealth).map(([sensorKey, state]) => {
    const normalizedState = String(state ?? 'UNKNOWN').toUpperCase()
    const isOk = normalizedState === 'OK' || normalizedState === 'ONLINE' || normalizedState === 'UP'
    return {
      key: sensorKey,
      rawState: String(state ?? 'UNKNOWN'),
      isOk,
    }
  })

  if (entries.length === 0) {
    return { entries: [], overall: 'UNKNOWN' }
  }

  const allOk = entries.every((e) => e.isOk)
  return {
    entries,
    overall: allOk ? 'OK' : 'DAMAGED',
  }
}

function normalizeSensor(item) {
  const rawStatus = String(item.status || '').toUpperCase()
  const isUp = rawStatus === 'UP' || rawStatus === 'ONLINE'
  const parsedHealth = normalizeSensorsHealth(item.sensors_health)

  return {
    device_id: item.device_id,
    station_name: item.label || item.station_name || item.name || item.device_id,
    status: isUp ? 'ONLINE' : 'OFFLINE',
    rawStatus: rawStatus || (isUp ? 'UP' : 'DOWN'),
    offline_reason: isUp ? null : item.offline_reason || item.reason || null,
    lat: typeof item.lat === 'number' ? item.lat : item.lat ?? null,
    lon: typeof item.lon === 'number' ? item.lon : item.lon ?? null,
    location_updated_at: item.location_updated_at ?? null,
    last_seen: item.last_seen ?? null,
    updated_at: item.updated_at ?? null,
    battery_level: item.battery_level ?? null,
    firmware_version: item.firmware_version ?? null,
    sensors_health: item.sensors_health ?? null,
    sensorsHealthEntries: parsedHealth.entries,
    sensorsHealthOverall: parsedHealth.overall,
    ewma: item.ewma ?? {
      phase: 'ACTIVE',
      samples_seen: null,
      warmup_target: 15,
      last_reset_at: null,
      active_anomalies_count: 0,
    },
  }
}

export function useSensorStatus() {
  const [devices, setDevices] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [savingId, setSavingId] = useState(null)
  const [resettingId, setResettingId] = useState(null)

  const fetchSensors = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const { data } = await axiosInstance.get(ENDPOINTS.sensors.list)
      const list = Array.isArray(data?.sensors) ? data.sensors : []

      let ewmaMap = {}
      try {
        const { data: ewmaRes } = await axiosInstance.get(ENDPOINTS.anomalies.status)
        ewmaMap = ewmaRes?.devices || {}
      } catch {
        ewmaMap = {}
      }

      setDevices((prev) => {
        const prevById = new Map(prev.map((d) => [d.device_id, d]))
        return list.map((raw) => {
          const base = normalizeSensor(raw)
          const existing = prevById.get(base.device_id)
          const remoteEwma = ewmaMap[base.device_id]

          const nextEwma = remoteEwma
            ? {
                phase: remoteEwma.phase || 'WARMUP',
                samples_seen: remoteEwma.samples_seen ?? 0,
                warmup_target: remoteEwma.warmup_target ?? 15,
                last_reset_at:
                  remoteEwma.samples_seen === 0
                    ? existing?.ewma?.last_reset_at || 'Resettata'
                    : existing?.ewma?.last_reset_at || null,
                active_anomalies_count: existing?.ewma?.active_anomalies_count ?? 0,
                metrics: remoteEwma.metrics || {},
              }
            : {
                phase: 'WARMUP',
                samples_seen: 0,
                warmup_target: 15,
                last_reset_at: existing?.ewma?.last_reset_at || null,
                active_anomalies_count: existing?.ewma?.active_anomalies_count ?? 0,
              }

          return {
            ...base,
            station_name:
              raw.label || raw.station_name || raw.name || existing?.station_name || base.device_id,
            ewma: nextEwma,
          }
        })
      })
    } catch (err) {
      const msg =
        err.response?.data?.detail ||
        err.message ||
        'Errore nel caricamento dello stato sensori'
      setError(msg)
    } finally {
      setLoading(false)
    }
  }, [])

  const saveSensorLocation = useCallback(async (deviceId, { lat, lon, station_name }) => {
    setSavingId(deviceId)
    try {
      const locationUrl = ENDPOINTS.sensors.location
        ? ENDPOINTS.sensors.location(deviceId)
        : ENDPOINTS.sensors.coordinates(deviceId).replace(/\/coordinates$/, '/location')

      const { data } = await axiosInstance.put(locationUrl, {
        lat,
        lon,
        label: station_name,
      })

      setDevices((prev) =>
        prev.map((d) =>
          d.device_id === deviceId
            ? {
                ...d,
                lat: data?.lat ?? lat,
                lon: data?.lon ?? lon,
                location_updated_at: data?.location_updated_at ?? new Date().toISOString(),
                station_name: data && 'label' in data ? (data.label ?? null) : (station_name ?? null),
              }
            : d
        )
      )

      return { ok: true, data }
    } catch (err) {
      const msg =
        err.response?.data?.detail ||
        err.message ||
        'Errore durante il salvataggio delle coordinate'
      return { ok: false, error: msg }
    } finally {
      setSavingId(null)
    }
  }, [])

  const resetAnomalyMemory = useCallback(async (deviceId) => {
    setResettingId(deviceId)
    try {
      const { data } = await axiosInstance.delete(ENDPOINTS.anomalies.resetMemory(deviceId))

      setDevices((prev) =>
        prev.map((d) =>
          d.device_id === deviceId
            ? {
                ...d,
                ewma: {
                  phase: 'WARMUP',
                  samples_seen: 0,
                  warmup_target: d.ewma?.warmup_target ?? 15,
                  last_reset_at: new Date().toLocaleTimeString('it-IT', {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                  }),
                  active_anomalies_count: 0,
                },
              }
            : d
        )
      )

      return { ok: true, data }
    } catch (err) {
      if (err.response?.status === 404) {
        return {
          ok: false,
          notFound: true,
          error: err.response?.data?.detail || `Nessuna memoria trovata per '${deviceId}'`,
        }
      }
      const msg =
        err.response?.data?.detail ||
        err.message ||
        'Errore durante il reset della memoria EWMA'
      return { ok: false, error: msg }
    } finally {
      setResettingId(null)
    }
  }, [])

  return {
    devices,
    loading,
    error,
    savingId,
    resettingId,
    fetchSensors,
    saveSensorLocation,
    resetAnomalyMemory,
  }
}