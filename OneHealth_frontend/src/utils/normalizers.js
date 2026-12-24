export function normalizeText(value) {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : null
}

export function normalizeCoords(lat, lon) {
  if (lat == null || lon == null) return null
  const numLat = Number(lat)
  const numLon = Number(lon)
  if (!Number.isFinite(numLat) || !Number.isFinite(numLon)) return null
  return { lat: numLat, lon: numLon }
}

function normalizeSensorsHealth(rawHealth) {
  if (!rawHealth || typeof rawHealth !== 'object') {
    return { entries: [], overall: 'UNKNOWN' }
  }

  const entries = Object.entries(rawHealth).map(([sensorKey, state]) => {
    const normalizedState = String(state ?? 'UNKNOWN').toUpperCase()
    return {
      key: sensorKey,
      rawState: String(state ?? 'UNKNOWN'),
      isOk: normalizedState === 'OK',
    }
  })

  if (entries.length === 0) {
    return { entries: [], overall: 'UNKNOWN' }
  }

  return {
    entries,
    overall: entries.every((e) => e.isOk) ? 'OK' : 'DAMAGED',
  }
}

function normalizeEwmaStatus(remoteEwma, existingEwma = null) {
  const warmupTarget = remoteEwma?.warmup_target ?? existingEwma?.warmup_target ?? 15

  if (!remoteEwma) {
    return {
      phase: 'WARMUP',
      active_metrics: [],
      warmup_metrics: [],
      samples_seen: 0,
      warmup_target: warmupTarget,
      last_reset_at: existingEwma?.last_reset_at ?? null,
      active_anomalies_count: existingEwma?.active_anomalies_count ?? 0,
      metrics: {},
    }
  }

  const samplesSeen = remoteEwma.samples_seen ?? 0
  const metrics = remoteEwma.metrics || {}
  // Le liste arrivano dal backend; se mancano (versione precedente) si ricavano dalle metriche
  const activeMetrics = Array.isArray(remoteEwma.active_metrics)
    ? remoteEwma.active_metrics
    : Object.keys(metrics).filter((k) => !metrics[k]?.is_warmup)
  const warmupMetrics = Array.isArray(remoteEwma.warmup_metrics)
    ? remoteEwma.warmup_metrics
    : Object.keys(metrics).filter((k) => metrics[k]?.is_warmup)
  return {
    phase: remoteEwma.phase || 'WARMUP',
    active_metrics: activeMetrics,
    warmup_metrics: warmupMetrics,
    samples_seen: samplesSeen,
    warmup_target: warmupTarget,
    last_reset_at:
      samplesSeen === 0
        ? existingEwma?.last_reset_at || 'Resettata'
        : existingEwma?.last_reset_at || null,
    active_anomalies_count: existingEwma?.active_anomalies_count ?? 0,
    metrics,
  }
}

export function normalizeFleetDevice(raw, remoteEwma = null, existingDevice = null) {
  const rawStatus = String(raw.status || '').toUpperCase()
  const isUp = rawStatus === 'UP'
  const parsedHealth = normalizeSensorsHealth(raw.sensors_health)
  const coords = normalizeCoords(raw.lat, raw.lon)

  return {
    device_id: raw.device_id,
    station_name: normalizeText(raw.label) || existingDevice?.station_name || null,
    status: isUp ? 'ONLINE' : 'OFFLINE',
    rawStatus: rawStatus || (isUp ? 'UP' : 'DOWN'),
    offline_reason: isUp ? null : raw.offline_reason || null,
    lat: coords ? coords.lat : null,
    lon: coords ? coords.lon : null,
    location_updated_at: raw.location_updated_at ?? null,
    last_seen: raw.last_seen ?? null,
    updated_at: raw.updated_at ?? null,
    battery_level: raw.battery_level ?? null,
    firmware_version: raw.firmware_version ?? null,
    sensors_health: raw.sensors_health ?? null,
    sensorsHealthEntries: parsedHealth.entries,
    sensorsHealthOverall: parsedHealth.overall,
    enabled: raw.enabled !== false,
    disabled_at: raw.disabled_at ?? null,
    disabled_reason: raw.disabled_reason ?? null,
    ewma: normalizeEwmaStatus(remoteEwma ?? raw.ewma, existingDevice?.ewma),
  }
}