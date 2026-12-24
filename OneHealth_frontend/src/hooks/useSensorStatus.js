import { useCallback, useEffect, useMemo, useState } from 'react'
import axiosInstance from '../services/axiosInstance'
import { ENDPOINTS } from '../constants/endpoints'
import { normalizeFleetDevice } from '../utils/normalizers'

export function useSensorStatus({ autoFetch = false } = {}) {
  const [devices, setDevices] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [savingId, setSavingId] = useState(null)
  const [resettingId, setResettingId] = useState(null)

  const fetchSensors = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [sensorsRes, ewmaRes] = await Promise.all([
        axiosInstance.get(ENDPOINTS.sensors.list),
        axiosInstance.get(ENDPOINTS.anomalies.status).catch(() => ({ data: { devices: {} } })),
      ])

      const list = Array.isArray(sensorsRes?.data?.sensors) ? sensorsRes.data.sensors : []
      const ewmaMap = ewmaRes?.data?.devices || {}

      setDevices((prev) => {
        const prevById = new Map(prev.map((d) => [d.device_id, d]))
        return list.map((raw) =>
          normalizeFleetDevice(raw, ewmaMap[raw.device_id], prevById.get(raw.device_id))
        )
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

  useEffect(() => {
    if (autoFetch) {
      fetchSensors()
    }
  }, [autoFetch, fetchSensors])

  // Le smartbox disabilitate non contano tra i nodi della rete
  const networkStats = useMemo(() => {
    const enabled = devices.filter((d) => d.enabled !== false)
    return {
      total: enabled.length,
      online: enabled.filter((d) => d.status === 'ONLINE').length,
      disabled: devices.length - enabled.length,
    }
  }, [devices])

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

  const [togglingId, setTogglingId] = useState(null)

  const setSensorEnabled = useCallback(async (deviceId, enabled, reason = null) => {
    setTogglingId(deviceId)
    try {
      const { data } = await axiosInstance.put(ENDPOINTS.sensors.enabled(deviceId), {
        enabled,
        reason: enabled ? null : reason,
      })

      setDevices((prev) =>
        prev.map((d) =>
          d.device_id === deviceId
            ? {
                ...d,
                enabled: data?.enabled ?? enabled,
                disabled_at: data?.disabled_at ?? null,
                disabled_reason: data?.disabled_reason ?? null,
              }
            : d
        )
      )
      return { ok: true, data }
    } catch (err) {
      const msg =
        err.response?.data?.detail ||
        err.message ||
        'Errore durante il cambio di stato del dispositivo'
      return { ok: false, error: msg }
    } finally {
      setTogglingId(null)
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
                  active_metrics: [],
                  warmup_metrics: [],
                  samples_seen: 0,
                  warmup_target: d.ewma?.warmup_target ?? 15,
                  last_reset_at: new Date().toLocaleTimeString('it-IT', {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                  }),
                  active_anomalies_count: 0,
                  metrics: {},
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
    networkStats,
    loading,
    error,
    savingId,
    resettingId,
    togglingId,
    fetchSensors,
    saveSensorLocation,
    setSensorEnabled,
    resetAnomalyMemory,
  }
}