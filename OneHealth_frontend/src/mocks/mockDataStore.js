const STORAGE_KEY = 'onehealth_mock_state_v1'

function buildDefaultState() {
  return {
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
    const {
      stations: _ignoredStations,
      services: _ignoredServices,
      anomalies: _ignoredAnomalies,
      ...cleanParsed
    } = parsed || {}

    return {
      ...buildDefaultState(),
      ...cleanParsed,
    }
  } catch {
    return buildDefaultState()
  }
}

export function saveMockState(state) {
  try {
    const {
      stations: _ignoredStations,
      services: _ignoredServices,
      anomalies: _ignoredAnomalies,
      ...cleanState
    } = state || {}
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cleanState))
  } catch (e) {
    console.warn('Impossibile salvare lo stato mock:', e)
  }
}

export function resetMockState() {
  const fresh = buildDefaultState()
  saveMockState(fresh)
  return fresh
}