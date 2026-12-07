import { INITIAL_STATIONS } from './lecceStations'

const STORAGE_KEY = 'onehealth_mock_state_v1'

// export function estimateHealthRiskScore(sensors) {
//   if (!sensors) return 0
//   const pm25Term = Math.max(0, sensors.pm25 / 15) * 28
//   const no2Term = Math.max(0, sensors.no2 / 25) * 26
//   const o3Term = Math.max(0, sensors.o3 / 100) * 18
//   const pahTerm = Math.max(0, sensors.pah / 1.0) * 28
//   const raw = pm25Term + no2Term + o3Term + pahTerm
//   return Math.min(100, Math.round(raw * 10) / 10)
// }

function buildDefaultState() {
  return {
    stations: INITIAL_STATIONS,
    services: [
      { id: 'auth_service', name: 'Keycloak Auth Service', port: 8080, status: 'UP', latencyMs: 18 },
      { id: 'emqx', name: 'EMQX MQTT Broker', port: 1883, status: 'UP', latencyMs: 9 },
      { id: 'sensor_status', name: 'Sensor Status Service', port: 8002, status: 'UP', latencyMs: 24 },
      { id: 'anomaly_detector', name: 'Anomaly Detector (EWMA)', port: 8003, status: 'UP', latencyMs: 31 },
      { id: 'data_service', name: 'Data & Telemetry Service', port: 8001, status: 'DEGRADED', latencyMs: 142 },
      { id: 'ml_inference', name: 'ML Inference (GAM/P-Spline)', port: 8004, status: 'UP', latencyMs: 67 },
      { id: 'notification_service', name: 'Notification Service', port: 8005, status: 'UP', latencyMs: 21 },
    ],
    anomalies: [
      {
        id: 'ANOM-104',
        timestamp: '2026-11-26T19:15:00Z',
        source: 'ENVIRONMENT',
        device_id: 'SMARTBOX-LE-04',
        station_name: 'Tangenziale Ovest - Zona Industriale',
        metric: 'no2',
        value: 51.4,
        expected: 31.0,
        z_score: 3.42,
        classification: 'CONFIRMED', // 'WARMUP' | 'CONFIRMED'
      },
      {
        id: 'ANOM-103',
        timestamp: '2026-11-26T14:00:00Z',
        source: 'HEALTH_AGGREGATE',
        device_id: null,
        station_name: 'Aggregato Cittadino (Lecce)',
        metric: 'cough_and_wheeze_rate',
        value: 18.6,
        expected: 11.2,
        z_score: 2.88,
        classification: 'CONFIRMED',
      },
      {
        id: 'ANOM-102',
        timestamp: '2026-11-26T11:30:00Z',
        source: 'ENVIRONMENT',
        device_id: 'SMARTBOX-LE-03',
        station_name: 'Viale Università / Ecotekne',
        metric: 'pm25',
        value: 11.2,
        expected: 12.0,
        z_score: null,
        classification: 'WARMUP',
      },
    ],
    questionnaireSubmissions: {}, // { [userKey]: { date: 'YYYY-MM-DD', payload: {...} } }
    healthStatsByWindow: {
      '7d': {
        totalResponses: 418,
        coughRatePct: 14.2,
        shortnessOfBreathPct: 7.8,
      },
      '14d': {
        totalResponses: 892,
        coughRatePct: 12.9,
        shortnessOfBreathPct: 6.9,
      },
      '30d': {
        totalResponses: 1960,
        coughRatePct: 11.7,
        shortnessOfBreathPct: 6.2,
      },
    },
  }
}

export function loadMockState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      const fresh = buildDefaultState()
      localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh))
      return fresh
    }

    const parsed = JSON.parse(raw)

    if (import.meta.env.DEV) {
      return {
        ...parsed,
        stations: INITIAL_STATIONS,
      }
    }

    return parsed
  } catch {
    return buildDefaultState()
  }
}

export function saveMockState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch (e) {
    console.warn('Impossibile salvare lo stato mock:', e)
  }
}

export function resetMockState() {
  const fresh = buildDefaultState()
  saveMockState(fresh)
  return fresh
}