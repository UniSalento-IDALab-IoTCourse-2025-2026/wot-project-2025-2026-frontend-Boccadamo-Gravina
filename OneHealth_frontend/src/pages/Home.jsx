import { useEffect, useMemo, useState } from 'react'
import { Lock, Radio, RefreshCw } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useLatestMeasurements } from '../hooks/useLatestMeasurements'
import { useSensorStatus } from '../hooks/useSensorStatus'
import { useHealthRisk } from '../hooks/useHealthRisk'
import {
  getMeasurementCoords,
  getReferenceTimestamp,
  isStationEligibleForPollutant,
} from '../utils/measurementRules'
import { getMeasurementDisplayName, resolveStationName } from '../utils/stationIdentity'
import LecceAirQualityMap from '../components/map/LecceAirQualityMap'
import HealthRiskMap from '../components/map/HealthRiskMap'
import StationDetailCard from '../components/home/StationDetailCard'
import GuidanceCard from '../components/home/GuidanceCard'
import HealthKpiPanel from '../components/admin/HealthKpiPanel'

export default function Home() {
  const { isAuthenticated, user, login } = useAuth()
  const [selectedPollutant, setSelectedPollutant] = useState('pm25')
  const [selectedStationId, setSelectedStationId] = useState(null)

  const role = isAuthenticated ? user?.role : null
  const isAdmin = role === 'ADMIN'
  const isCitizen = role === 'CITIZEN'
  const canSeeHealthLayer = isAdmin || isCitizen

  // Misure pubbliche (sempre attive per tutti)
  const {
    stations: publicStations,
    loading: measurementsLoading,
    error: measurementsError,
    refresh: refreshMeasurements,
  } = useLatestMeasurements()

  // Stato flotta dispositivi ed EWMA (attivo solo per ADMIN)
  const {
    devices: fleetDevices,
    networkStats,
    fetchSensors: refreshFleet,
  } = useSensorStatus({ autoFetch: isAdmin })

  // Unione dati misure + flotta solo per ADMIN
  const stations = useMemo(() => {
    if (!isAdmin || fleetDevices.length === 0) return publicStations

    const fleetById = new Map(fleetDevices.map((d) => [d.device_id, d]))

    return publicStations.map((st) => {
      const meta = fleetById.get(st.device_id)
      if (!meta) return st

      const currentCoords =
        meta.lat != null && meta.lon != null ? { lat: meta.lat, lon: meta.lon } : null
      const currentLabel = resolveStationName({ label: meta.station_name }, st.currentLabel)

      // Mostra la label attuale solo se le coordinate coincidono, altrimenti usa il device_id
      // Questo controllo può essere fatto solo per gli admin, gli altri utenti vedono sempre la label
      const displayName = currentCoords
        ? getMeasurementDisplayName({
            deviceId: st.device_id,
            currentLabel,
            currentCoords,
            measurementCoords: st.latestMeasurement?.coords,
          })
        : currentLabel || st.device_id

      return {
        ...st,
        displayName,
        currentLabel,
        device: {
          status: meta.status,
          currentCoords,
          batteryLevel: meta.battery_level,
          firmwareVersion: meta.firmware_version,
          ewmaState: meta.ewma?.phase || 'INACTIVE',
          ewmaSamples: meta.ewma?.samples_seen ?? 0,
          lastSeen: meta.last_seen,
        },
      }
    })
  }, [isAdmin, publicStations, fleetDevices])

  const referenceTs = useMemo(() => getReferenceTimestamp(stations), [stations])

  const {
    scoresByStation,
    loading: riskLoading,
    error: riskError,
  } = useHealthRisk(stations, canSeeHealthLayer)

  const validStations = useMemo(() => {
    if (isAdmin) {
      return stations.filter((s) => getMeasurementCoords(s) !== null)
    }
    return stations.filter((s) =>
      isStationEligibleForPollutant(s, selectedPollutant, referenceTs)
    )
  }, [stations, isAdmin, selectedPollutant, referenceTs])

  useEffect(() => {
    if (validStations.length === 0) return
    const stillValid = validStations.some((s) => s.device_id === selectedStationId)
    if (!stillValid) {
      setSelectedStationId(validStations[0].device_id)
    }
  }, [validStations, selectedStationId])

  const selectedStation = useMemo(
    () => validStations.find((s) => s.device_id === selectedStationId) || null,
    [validStations, selectedStationId]
  )

  const handleRefreshAll = () => {
    refreshMeasurements()
    if (isAdmin) refreshFleet()
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <section className="bg-surface border border-line rounded-[var(--radius-xl2)] p-5 sm:p-6 shadow-[var(--shadow-card-sm)] flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="space-y-1.5 max-w-3xl">
          <h1 className="text-xl sm:text-2xl font-bold text-ink tracking-tight">
            Monitoraggio Qualità dell’Aria e Prevenzione Respiratoria
          </h1>
          <p className="text-sm text-ink-2 leading-relaxed">
            OneHealth collega le rilevazioni ambientali distribuite sul territorio di Lecce (PM2.5, NO₂, O₃, PAH)
            all’analisi epidemiologica dei sintomi respiratori, offrendo prevenzione ai cittadini e supporto
            decisionale agli amministratori.
          </p>
          <div className="pt-1 flex flex-wrap items-center gap-3 text-xs text-ink-2">
            {measurementsLoading && <span>Aggiornamento misurazioni...</span>}
            {!measurementsLoading && measurementsError && (
              <span className="text-danger font-medium">{measurementsError}</span>
            )}
            {!measurementsLoading && !measurementsError && (
              <span className="text-success font-medium">
                Misurazioni live
              </span>
            )}
            <button
              type="button"
              onClick={handleRefreshAll}
              className="inline-flex items-center gap-1 text-primary hover:underline font-medium cursor-pointer"
            >
              <RefreshCw size={12} /> Aggiorna
            </button>
          </div>
        </div>

        {/* Solo ADMIN vede il conteggio totale dei nodi della rete */}
        {isAdmin && (
          <div className="flex items-center gap-3 shrink-0 bg-bg-soft border border-line-2 rounded-2xl px-4 py-3">
            <Radio size={20} className="text-primary" />
            <div>
              <p className="text-xs text-ink-3">Totale nodi rete</p>
              <p className="text-base font-bold text-ink">
                {networkStats.online}{' '}
                <span className="text-xs font-normal text-ink-2">/ {networkStats.total} up</span>
              </p>
            </div>
          </div>
        )}
      </section>

      {/* Solo ADMIN: KPI Sanitari Aggregati */}
      {isAdmin && <HealthKpiPanel />}

      {/* Griglia Principale */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-6">
          {/* Visibile a TUTTI (guest, CITIZEN, ADMIN) */}
          <LecceAirQualityMap
            stations={stations}
            selectedPollutant={selectedPollutant}
            onSelectPollutant={setSelectedPollutant}
            selectedStationId={selectedStationId}
            onSelectStation={(st) => setSelectedStationId(st.device_id)}
            isAdmin={isAdmin}
          />

          {/* Visibile a CITIZEN e ADMIN: Mappa Health Risk Score ML */}
          {canSeeHealthLayer && (
            <HealthRiskMap
              stations={stations}
              scoresByStation={scoresByStation}
              loading={riskLoading}
              error={riskError}
              selectedStationId={selectedStationId}
              onSelectStation={(st) => setSelectedStationId(st.device_id)}
              isAdmin={isAdmin}
            />
          )}
        </div>

        <div className="lg:col-span-4 space-y-5">
          {/* Dettaglio misurazioni stazione: per tutti (score ML solo ad autenticati) */}
          <StationDetailCard
            station={selectedStation}
            referenceTs={referenceTs}
            showHealthScore={canSeeHealthLayer}
            riskEntry={selectedStation ? scoresByStation?.[selectedStation.device_id] : null}
            riskLoading={riskLoading}
            riskError={riskError}
            isAdmin={isAdmin}
          />

          {/* Consigli/Indicazioni: solo CITIZEN (personali) e ADMIN (ente locale) */}
          {canSeeHealthLayer && (
            <GuidanceCard stations={stations} role={role} />
          )}

          {/* Callout discreto per guest */}
          {!isAuthenticated && (
            <div className="bg-surface border border-line rounded-[var(--radius-xl2)] p-5 shadow-[var(--shadow-card-sm)] space-y-3">
              <div className="flex items-center gap-2 text-ink">
                <Lock size={16} className="text-primary" />
                <h3 className="text-sm font-bold">Funzionalità Riservate</h3>
              </div>
              <p className="text-xs text-ink-2 leading-relaxed">
                Accedi come cittadino di Lecce per visualizzare la mappa dell’<strong>Health Risk Score</strong>,
                ricevere consigli e contribuire al monitoraggio sanitario giornaliero.
              </p>
              <button
                type="button"
                onClick={login}
                className="w-full py-2 px-3 rounded-xl bg-primary text-surface hover:bg-secondary text-xs font-semibold transition-colors cursor-pointer"
              >
                Accedi o Registrati
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  )
}