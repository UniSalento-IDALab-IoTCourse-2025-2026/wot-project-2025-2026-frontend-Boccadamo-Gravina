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
  const env = typeof window !== 'undefined' && window._env_ ? window._env_ : import.meta.env
  const baseUrl = (env.VITE_KEYCLOAK_URL || 'http://localhost:8080').replace(/\/+$/, '')
  const realm = env.VITE_KEYCLOAK_REALM || 'onehealth_realm'
  return `${baseUrl}/realms/${realm}/.well-known/openid-configuration`
}

const SERVICE_CONFIGS = [
  { id: 'data_service', name: 'Data Service', getUrl: () => ENDPOINTS.data?.health },
  { id: 'sensor_status', name: 'Sensor Status', getUrl: () => ENDPOINTS.sensors?.health },
  { id: 'anomaly_detector', name: 'Anomaly Detector', getUrl: () => ENDPOINTS.anomalies?.health },
  { id: 'ml_inference', name: 'ML Inference Service', getUrl: () => ENDPOINTS.ml?.health },
  { id: 'notification_service', name: 'Notification Service', getUrl: () => ENDPOINTS.notifications?.health },
  { id: 'keycloak', name: 'Keycloak', getUrl: getKeycloakProbeUrl, probeHint: 'OIDC well-known' },
  { id: 'emqx', name: 'EMQX Broker', getUrl: () => ENDPOINTS.mqtt?.health, probeHint: 'Endpoint solo in sviluppo' },
]

function createInitialServices() {
  return SERVICE_CONFIGS.map(({ probeHint = '/health', getUrl: _getUrl, ...srv }) => ({
    ...srv,
    probeHint,
    status: 'DOWN',
    latencyMs: null,
    checkedAt: null,
  }))
}

async function runHealthProbe(url) {
  const checkedAt = formatNowTime()

  if (!url) {
    return { status: 'DOWN', latencyMs: null, checkedAt }
  }

  const start = performance.now()
  let status = 'DOWN'

  try {
    await axiosInstance.get(url, { skipAuthRedirect: true })
    status = 'UP'
  } catch {
    status = 'DOWN'
  }

  return {
    status,
    latencyMs: Math.max(1, Math.round(performance.now() - start)),
    checkedAt,
  }
}

export function useServicesHealth() {
  const [services, setServices] = useState(createInitialServices)
  const [checkingIds, setCheckingIds] = useState([])
  const [checkingAll, setCheckingAll] = useState(false)

  const applyPatches = useCallback((patchesById) => {
    setServices((prev) =>
      prev.map((srv) => (patchesById.has(srv.id) ? { ...srv, ...patchesById.get(srv.id) } : srv))
    )
  }, [])

  const probeSingleService = useCallback(
    async (target) => {
      setCheckingIds((prev) => (prev.includes(target.id) ? prev : [...prev, target.id]))
      try {
        const patch = await runHealthProbe(target.getUrl())
        applyPatches(new Map([[target.id, patch]]))
      } finally {
        setCheckingIds((prev) => prev.filter((id) => id !== target.id))
      }
    },
    [applyPatches]
  )

  const checkOne = useCallback(
    async (serviceId) => {
      const target = SERVICE_CONFIGS.find((s) => s.id === serviceId)
      if (!target) return
      await probeSingleService(target)
    },
    [probeSingleService]
  )

  const checkAll = useCallback(async () => {
    setCheckingAll(true)

    try {
      for (const srv of SERVICE_CONFIGS) {
        await probeSingleService(srv)
      }
    } finally {
      setCheckingAll(false)
    }
  }, [probeSingleService])

  return {
    services,
    checkingIds,
    checkingAll,
    checkOne,
    checkAll,
  }
}