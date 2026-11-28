import { useCallback, useState } from 'react'
import axiosInstance from '../services/axiosInstance'
import { ENDPOINTS } from '../constants/endpoints'

function formatNowTime() {
  return new Date().toLocaleTimeString('it-IT', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

function getKeycloakProbeUrl() {
  const env = window._env_ || import.meta.env
  const baseUrl = (env.VITE_KEYCLOAK_URL || 'http://localhost:8080').replace(/\/+$/, '')
  const realm = env.VITE_KEYCLOAK_REALM || 'onehealth_realm'
  return `${baseUrl}/realms/${realm}/.well-known/openid-configuration`
}

const INITIAL_SERVICES = [
  {
    id: 'data_service',
    name: 'Data Service',
    probeHint: '/health',
    url: ENDPOINTS.data.health,
    status: 'DOWN',
    latencyMs: null,
    checkedAt: null,
  },
  {
    id: 'sensor_status',
    name: 'Sensor Status',
    probeHint: '/health',
    url: ENDPOINTS.sensors.health,
    status: 'DOWN',
    latencyMs: null,
    checkedAt: null,
  },
  {
    id: 'anomaly_detector',
    name: 'Anomaly Detector',
    probeHint: '/health',
    url: ENDPOINTS.anomalies.health,
    status: 'DOWN',
    latencyMs: null,
    checkedAt: null,
  },
  {
    id: 'ml_inference',
    name: 'ML Inference Service',
    probeHint: '/health',
    url: ENDPOINTS.ml.health,
    status: 'DOWN',
    latencyMs: null,
    checkedAt: null,
  },
  {
    id: 'notification_service',
    name: 'Notification Service',
    probeHint: '/health',
    url: ENDPOINTS.notifications.health,
    status: 'DOWN',
    latencyMs: null,
    checkedAt: null,
  },
  {
    id: 'keycloak',
    name: 'Keycloak',
    probeHint: 'OIDC well-known',
    url: getKeycloakProbeUrl(),
    status: 'DOWN',
    latencyMs: null,
    checkedAt: null,
  },
  {
    id: 'emqx',
    name: 'EMQX Broker',
    probeHint: 'Endpoint non configurato',
    url: null, // non so se mai ci sarà
    status: 'DOWN',
    latencyMs: null,
    checkedAt: null,
  },
]

export function useHealth() {
  const [services, setServices] = useState(INITIAL_SERVICES)
  const [checkingIds, setCheckingIds] = useState([])
  const [checkingAll, setCheckingAll] = useState(false)

  const checkOne = useCallback(async (serviceId) => {
    const target = services.find((s) => s.id === serviceId)
    if (!target) return

    setCheckingIds((prev) => (prev.includes(serviceId) ? prev : [...prev, serviceId]))

    const start = performance.now()
    let nextStatus = 'DOWN'
    let nextLatency = null

    try {
      if (!target.url) {
        throw new Error('Endpoint non configurato')
      }
      await axiosInstance.get(target.url, { skipAuthRedirect: true })
      nextStatus = 'UP'
      nextLatency = Math.max(1, Math.round(performance.now() - start))
    } catch {
      nextStatus = 'DOWN'
      nextLatency = Math.max(1, Math.round(performance.now() - start))
    } finally {
      const checkedAt = formatNowTime()
      setServices((prev) =>
        prev.map((srv) =>
          srv.id === serviceId
            ? { ...srv, status: nextStatus, latencyMs: nextLatency, checkedAt }
            : srv
        )
      )
      setCheckingIds((prev) => prev.filter((id) => id !== serviceId))
    }
  }, [services])

  const checkAll = useCallback(async () => {
    setCheckingAll(true)
    const ids = services.map((s) => s.id)
    setCheckingIds(ids)

    await Promise.all(
      services.map(async (srv) => {
        const start = performance.now()
        let nextStatus = 'DOWN'
        let nextLatency = null

        try {
          if (!srv.url) {
            throw new Error('Endpoint non configurato')
          }
          await axiosInstance.get(srv.url, { skipAuthRedirect: true })
          nextStatus = 'UP'
          nextLatency = Math.max(1, Math.round(performance.now() - start))
        } catch {
          nextStatus = 'DOWN'
          nextLatency = Math.max(1, Math.round(performance.now() - start))
        }

        const checkedAt = formatNowTime()
        setServices((prev) =>
          prev.map((item) =>
            item.id === srv.id
              ? { ...item, status: nextStatus, latencyMs: nextLatency, checkedAt }
              : item
          )
        )
      })
    )

    setCheckingIds([])
    setCheckingAll(false)
  }, [services])

  return {
    services,
    checkingIds,
    checkingAll,
    checkOne,
    checkAll,
  }
}