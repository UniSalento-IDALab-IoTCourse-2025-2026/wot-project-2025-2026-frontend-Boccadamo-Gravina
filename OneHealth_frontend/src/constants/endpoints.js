const getEnv = (key) => window._env_?.[key] || import.meta.env[key]

const SENSOR_STATUS_BASE = getEnv('VITE_SENSOR_STATUS_URL') || 'http://localhost:8002'
const ANOMALY_DETECTOR_BASE = getEnv('VITE_ANOMALY_DETECTOR_URL') || 'http://localhost:8003'
const DATA_SERVICE_BASE = getEnv('VITE_DATA_SERVICE_URL') || 'http://localhost:8004'
const ML_INFERENCE_BASE = getEnv('VITE_ML_INFERENCE_URL') || 'http://localhost:8005'
const NOTIFICATION_SERVICE_BASE = getEnv('VITE_NOTIFICATION_SERVICE_URL') || 'http://localhost:8006'

export const ENDPOINTS = {
  sensors: {
    list: `${SENSOR_STATUS_BASE}/sensors/status`,
    // byId: (deviceId) => `${SENSOR_STATUS_BASE}/sensors/${deviceId}/status`,
    labels: `${SENSOR_STATUS_BASE}/sensors/labels`,
    location: (deviceId) => `${SENSOR_STATUS_BASE}/sensors/${deviceId}/location`,
    enabled: (deviceId) => `${SENSOR_STATUS_BASE}/sensors/${deviceId}/enabled`,
    health: `${SENSOR_STATUS_BASE}/health`,
  },
  anomalies: {
    status: `${ANOMALY_DETECTOR_BASE}/anomalies/status`,
    resetMemory: (deviceId) => `${ANOMALY_DETECTOR_BASE}/anomalies/${deviceId}/memory`,
    health: `${ANOMALY_DETECTOR_BASE}/health`,
  },
  data: {
    measurementsLatest: `${DATA_SERVICE_BASE}/data/measurements/latest`,
    measurements: `${DATA_SERVICE_BASE}/data/measurements`,
    measurementsDeviceLatest: (deviceId) => `${DATA_SERVICE_BASE}/data/measurements/${deviceId}/latest`,
    questionnaire: `${DATA_SERVICE_BASE}/health-questionnaire`,
    questionnaireStats: `${DATA_SERVICE_BASE}/health-questionnaire/stats`,
    historyMeasurements: `${DATA_SERVICE_BASE}/data/history/measurements`,
    historyQuestionnaire: `${DATA_SERVICE_BASE}/data/history/questionnaire`,
    health: `${DATA_SERVICE_BASE}/health`,
  },
  ml: {
    healthRiskBatch: `${ML_INFERENCE_BASE}/inference/dalys`,
    health: `${ML_INFERENCE_BASE}/health`,
  },
  notifications: {
    list: `${NOTIFICATION_SERVICE_BASE}/notifications`,
    markAsRead: (id) => `${NOTIFICATION_SERVICE_BASE}/notifications/${id}/read`,
    markAllAsRead: `${NOTIFICATION_SERVICE_BASE}/notifications/read-all`,
    unreadCount: `${NOTIFICATION_SERVICE_BASE}/notifications/unread-count`,
    health: `${NOTIFICATION_SERVICE_BASE}/health`,
  },
  mqtt: {
    health: `/emqx-status`
  }

}