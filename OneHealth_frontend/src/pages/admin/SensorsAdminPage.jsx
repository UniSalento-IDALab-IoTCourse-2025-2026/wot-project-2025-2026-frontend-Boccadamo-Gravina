import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, CheckCircle2, MapPin, Power, PowerOff, RefreshCw, RotateCcw, Search } from 'lucide-react'
import { useSensorStatus } from '../../hooks/useSensorStatus'
import { useNotification } from '../../context/NotificationContext'
import SensorKpiGrid from '../../components/admin/sensors/SensorKpiGrid'
import SensorStatusBadge from '../../components/admin/sensors/SensorStatusBadge'
import SensorCoordinatesModal from '../../components/admin/sensors/SensorCoordinatesModal'
import ConfirmResetEwmaModal from '../../components/admin/sensors/ConfirmResetEwmaModal'
import SensorHardwareHealthCell from '../../components/admin/sensors/SensorHardwareHealthCell'
import EwmaPhaseCell from '../../components/admin/sensors/EwmaPhaseCell'
import ToggleSensorEnabledModal from '../../components/admin/sensors/ToggleSensorEnabledModal'

function formatDisabledAt(iso) {
  if (!iso) return null
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return null
  return d.toLocaleString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

export default function SensorsAdminPage() {
  const { notify } = useNotification()
  const {
    devices,
    loading,
    error,
    savingId,
    resettingId,
    togglingId,
    fetchSensors,
    saveSensorLocation,
    setSensorEnabled,
    resetAnomalyMemory,
  } = useSensorStatus()
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [coordDevice, setCoordDevice] = useState(null)
  const [resetDevice, setResetDevice] = useState(null)
  const [toggleDevice, setToggleDevice] = useState(null)

  useEffect(() => {
    fetchSensors()
  }, [fetchSensors])

  // Contatori e filtri UP/DOWN/coordinate riguardano solo le smartbox abilitate;
  // le disabilitate si vedono solo con il filtro dedicato.
  const stats = useMemo(() => {
    const enabled = devices.filter((d) => d.enabled !== false)
    return {
      total: enabled.length,
      up: enabled.filter((d) => d.status === 'ONLINE').length,
      down: enabled.filter((d) => d.status !== 'ONLINE').length,
      missingCoords: enabled.filter((d) => d.lat == null || d.lon == null).length,
      disabled: devices.length - enabled.length,
    }
  }, [devices])
  const filteredDevices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return devices.filter((dev) => {
      const matchesText =
        !q ||
        dev.device_id.toLowerCase().includes(q) ||
        (dev.station_name || '').toLowerCase().includes(q)
      if (!matchesText) return false
      const isEnabled = dev.enabled !== false
      if (statusFilter === 'DISABLED') return !isEnabled
      if (!isEnabled) return false
      if (statusFilter === 'UP') return dev.status === 'ONLINE'
      if (statusFilter === 'DOWN') return dev.status !== 'ONLINE'
      if (statusFilter === 'NO_COORDS') return dev.lat == null || dev.lon == null
      return true
    })
  }, [devices, searchQuery, statusFilter])

  async function handleToggleEnabled(reason) {
    if (!toggleDevice) return
    const nextEnabled = toggleDevice.enabled === false
    const res = await setSensorEnabled(toggleDevice.device_id, nextEnabled, reason)
    if (res.ok) {
      notify(
        nextEnabled
          ? `${toggleDevice.device_id} riabilitata.`
          : `${toggleDevice.device_id} disabilitata: non compare più su mappe, rischio e What-If.`,
        'success'
      )
      setToggleDevice(null)
    } else {
      notify(res.error, 'error')
    }
  }

  async function handleSaveCoords({ station_name, lat, lon }) {
    if (!coordDevice) return
    const res = await saveSensorLocation(coordDevice.device_id, { lat, lon, station_name })
    if (res.ok) {
      const coordsLabel =
        lat != null && lon != null
          ? ` (${Number(lat).toFixed(4)}, ${Number(lon).toFixed(4)})`
          : ''
      notify(`Configurazione salvata per ${coordDevice.device_id} ${coordsLabel}.`, 'success')
      setCoordDevice(null)
      await fetchSensors()
    } else {
      notify(res.error || 'Errore durante il salvataggio.', 'error')
    }
  }

  async function handleResetEwma() {
    if (!resetDevice) return
    const res = await resetAnomalyMemory(resetDevice.device_id)
    if (res.ok) {
      notify(`Memoria EWMA eliminata per ${resetDevice.device_id}: avviato warm-up.`, 'success')
      setResetDevice(null)
    } else {
      notify(res.error, res.notFound ? 'warning' : 'error')
      setResetDevice(null)
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <section className="bg-surface border border-line rounded-[var(--radius-xl2)] p-5 sm:p-6 shadow-[var(--shadow-card-sm)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-xl sm:text-2xl font-bold text-ink tracking-tight">
            Gestione Sensori IoT
          </h1>
          <p className="text-sm text-ink-2">
            Verifica stato UP/DOWN, assegna coordinate cliccando sulla mappa o a mano e azzera la memoria EWMA per anomaly detection.
          </p>
        </div>

        <button
          type="button"
          onClick={fetchSensors}
          disabled={loading}
          className="self-start sm:self-center inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-bg-soft hover:bg-accent-soft text-ink hover:text-secondary border border-line text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw size={14} className={`shrink-0 ${loading ? 'animate-spin' : ''}`} />
          <span>Aggiorna</span>
        </button>
      </section>

      {error && (
        <section className="bg-severe-soft border border-danger/30 rounded-2xl p-4 text-xs font-medium text-severe flex items-center justify-between gap-3">
          <span>{error}</span>
          <button
            type="button"
            onClick={fetchSensors}
            className="px-3 py-1 rounded-lg bg-surface text-ink font-semibold border border-line cursor-pointer"
          >
            Riprova
          </button>
        </section>
      )}

      <SensorKpiGrid stats={stats} />

      <section className="bg-surface border border-line rounded-[var(--radius-xl2)] p-4 shadow-[var(--shadow-card-sm)] flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search size={16} className="text-ink-3 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cerca device_id o postazione..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-bg-soft border border-line text-xs sm:text-sm text-ink placeholder:text-ink-3 focus:outline-none focus:border-primary"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'ALL', label: 'Tutti gli attivi' },
            { id: 'UP', label: 'Solo UP' },
            { id: 'DOWN', label: 'Solo DOWN' },
            { id: 'NO_COORDS', label: 'Senza coordinate' },
            { id: 'DISABLED', label: `Disabilitati (${stats.disabled})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                statusFilter === tab.id
                  ? 'bg-primary text-surface'
                  : 'bg-bg-soft text-ink-2 hover:text-ink border border-line-2'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </section>

      <section className="bg-surface border border-line rounded-[var(--radius-xl2)] shadow-[var(--shadow-card-sm)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-line bg-bg-soft/80 text-[11px] font-semibold uppercase tracking-wider text-ink-3">
                <th className="py-3 px-4">Dispositivo</th>
                <th className="py-3 px-4">Stato Connessione</th>
                <th className="py-3 px-4">Stato Sensori</th>
                <th className="py-3 px-4">Coordinate</th>
                <th className="py-3 px-4">Memoria EWMA</th>
                <th className="py-3 px-4 text-right">Azioni</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-2 text-sm">
              {loading && devices.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 px-4 text-center text-xs text-ink-3">
                    Caricamento sensori in corso...
                  </td>
                </tr>
              ) : filteredDevices.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 px-4 text-center text-xs text-ink-3">
                    Nessun sensore trovato con i filtri correnti.
                  </td>
                </tr>
              ) : (
                filteredDevices.map((dev) => {
                  const hasCoords = dev.lat != null && dev.lon != null
                  const isDisabled = dev.enabled === false

                  return (
                    <tr
                      key={dev.device_id}
                      className={`hover:bg-bg-soft/60 transition-colors ${isDisabled ? 'bg-bg-soft/40' : ''}`}
                    >
                      <td className="py-3.5 px-4 align-top">
                        <div className="font-bold text-ink text-xs sm:text-sm">{dev.device_id}</div>
                        {isDisabled && (
                          <div className="mt-1 space-y-0.5">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-line-2 text-ink-2">
                              <PowerOff size={11} />
                              Disabilitata
                              {formatDisabledAt(dev.disabled_at) ? ` dal ${formatDisabledAt(dev.disabled_at)}` : ''}
                            </span>
                            {dev.disabled_reason && (
                              <p className="text-[11px] text-ink-3 max-w-[220px]">{dev.disabled_reason}</p>
                            )}
                          </div>
                        )}
                        <div className="text-xs text-ink-2">{dev.station_name}</div>
                        <div className="text-[11px] text-ink-3 mt-0.5">
                          {dev.firmware_version ? `FW ${dev.firmware_version} - ` : ''}
                          {dev.battery_level != null ? `Batt. ${dev.battery_level}% - ` : ''}
                          {dev.last_seen || 'N/D'}
                        </div>
                      </td>

                      {/* Colonna Stato UP / DOWN + reason se DOWN */}
                      <td className="py-3.5 px-4 align-top">
                        <div className="space-y-1">
                          <SensorStatusBadge status={dev.status} />
                          {dev.status !== 'ONLINE' && (
                            <p className="text-[11px] text-severe bg-severe-soft/60 border border-danger/20 rounded-lg px-2 py-1 max-w-[200px]">
                              <span className="font-semibold">Motivo:</span>{' '}
                              {dev.offline_reason || 'Non specificato'}
                            </p>
                          )}
                        </div>
                      </td>

                      {/* Colonna Stato Sensori (OK / Danneggiati) */}
                      <td className="py-3.5 px-4 align-top">
                        <SensorHardwareHealthCell
                          entries={dev.sensorsHealthEntries}
                          overall={dev.sensorsHealthOverall}
                        />
                      </td>

                      <td className="py-3.5 px-4 align-top">
                        {hasCoords ? (
                          <div>
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-ink">
                              <CheckCircle2 size={13} className="text-success" />
                              {Number(dev.lat).toFixed(4)}, {Number(dev.lon).toFixed(4)}
                            </span>
                          </div>
                        ) : (
                          <div>
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-warning">
                              <AlertTriangle size={13} />
                              Senza coordinate
                            </span>
                            <p className="text-[11px] text-ink-3">Escluso da mappa pubblica</p>
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 align-top">
                        <EwmaPhaseCell ewma={dev.ewma} />
                      </td>

                      <td className="py-3.5 px-4 align-top text-right">
                        <div className="inline-flex flex-wrap justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setCoordDevice(dev)}
                            disabled={savingId === dev.device_id}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-bg-soft hover:bg-accent-soft text-ink hover:text-secondary border border-line transition-colors disabled:opacity-50 cursor-pointer"
                          >
                            <MapPin size={13} className="shrink-0"/>
                            <span>{hasCoords ? 'Modifica coord. / nome' : 'Imposta coord.'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setResetDevice(dev)}
                            disabled={resettingId === dev.device_id}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-danger/10 hover:bg-danger text-danger hover:text-surface transition-colors disabled:opacity-50 cursor-pointer"
                          >
                            <RotateCcw size={13} className="shrink-0"/>
                            <span>Reset EWMA</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setToggleDevice(dev)}
                            disabled={togglingId === dev.device_id}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors disabled:opacity-50 cursor-pointer ${
                              isDisabled
                                ? 'bg-accent-soft text-secondary border-line hover:bg-primary hover:text-surface'
                                : 'bg-bg-soft text-ink-2 border-line hover:text-ink'
                            }`}
                          >
                            {isDisabled ? <Power size={13} className="shrink-0" /> : <PowerOff size={13} className="shrink-0" />}
                            <span>{isDisabled ? 'Riabilita' : 'Disabilita'}</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {coordDevice && (
        <SensorCoordinatesModal
          device={coordDevice}
          onClose={() => setCoordDevice(null)}
          onSave={handleSaveCoords}
        />
      )}

      {toggleDevice && (
        <ToggleSensorEnabledModal
          device={toggleDevice}
          busy={togglingId === toggleDevice.device_id}
          onClose={() => setToggleDevice(null)}
          onConfirm={handleToggleEnabled}
        />
      )}

      {resetDevice && (
        <ConfirmResetEwmaModal
          device={resetDevice}
          onClose={() => setResetDevice(null)}
          onConfirm={handleResetEwma}
        />
      )}
    </div>
  )
}