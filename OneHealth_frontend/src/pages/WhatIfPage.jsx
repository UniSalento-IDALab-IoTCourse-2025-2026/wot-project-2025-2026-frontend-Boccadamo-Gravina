import { useCallback, useMemo, useRef, useState } from 'react'
import { AlertTriangle, FileDown, RefreshCw } from 'lucide-react'
import { useLatestMeasurements } from '../hooks/useLatestMeasurements'
import { useWhatIfSimulation } from '../hooks/useWhatIfSimulation'
import { getStationsWithAnyPollutant, getReferenceTimestamp, EXPIRING_LABEL } from '../utils/measurementRules'
import { classifyRiskScore } from '../utils/airQualityScale'
import { summarizeScenario } from '../utils/whatIf'
import { downloadWhatIfReport } from '../utils/whatIfReport'
import { INFLUENCE_THRESHOLD, INTERVENTION_TYPES_BY_ID } from '../constants/interventions'
import InterventionPanel from '../components/whatif/InterventionPanel'
import WhatIfMap from '../components/whatif/WhatIfMap'
import ScenarioComparison from '../components/whatif/ScenarioComparison'

function formatSnapshot(ts) {
  if (ts == null) return 'n.d.'
  return new Intl.DateTimeFormat('it-IT', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(ts))
}

export default function WhatIfPage() {
  // Le misure vengono lette una volta all'apertura (o con "Aggiorna dati"):
  // la base del confronto resta ferma mentre si costruisce lo scenario.
  const { stations, loading: measurementsLoading, error: measurementsError, refresh } = useLatestMeasurements()

  // Anche le stazioni con sensori incompleti: contano per gli inquinanti che misurano,
  // ma restano fuori dal calcolo del rischio (vedi riskEligible in utils/whatIf.js)
  const eligibleStations = useMemo(() => getStationsWithAnyPollutant(stations), [stations])
  const referenceTs = useMemo(() => getReferenceTimestamp(stations), [stations])

  const [selectedTypeId, setSelectedTypeId] = useState('ztl')
  const [interventions, setInterventions] = useState([])
  const [selectedInterventionId, setSelectedInterventionId] = useState(null)
  const [selectedStationId, setSelectedStationId] = useState(null)
  const [metric, setMetric] = useState('risk')
  const [view, setView] = useState('scenario')
  const nextIdRef = useRef(1)

  const { rows, risk, loading: simLoading, error: simError } = useWhatIfSimulation(
    eligibleStations,
    interventions
  )

  const summary = useMemo(() => summarizeScenario(rows, risk, classifyRiskScore), [rows, risk])

  const influencedCountById = useMemo(() => {
    const counts = {}
    for (const row of rows) {
      for (const inf of row.influences) {
        if (inf.weight >= INFLUENCE_THRESHOLD) counts[inf.id] = (counts[inf.id] || 0) + 1
      }
    }
    return counts
  }, [rows])

  const handleMapClick = useCallback(
    ({ lat, lon }) => {
      const type = INTERVENTION_TYPES_BY_ID[selectedTypeId]
      if (!type) return
      const id = `iv-${nextIdRef.current++}`
      setInterventions((prev) => [
        ...prev,
        {
          id,
          typeId: type.id,
          lat,
          lon,
          radiusKm: type.defaultRadiusKm,
          intensity: 1,
          changes: { ...type.changes },
          description: '',
        },
      ])
      setSelectedInterventionId(id)
    },
    [selectedTypeId]
  )

  const handleUpdateIntervention = useCallback((id, patch) => {
    setInterventions((prev) => prev.map((iv) => (iv.id === id ? { ...iv, ...patch } : iv)))
  }, [])

  const handleRemoveIntervention = useCallback((id) => {
    setInterventions((prev) => prev.filter((iv) => iv.id !== id))
    setSelectedInterventionId((cur) => (cur === id ? null : cur))
  }, [])

  const handleClearAll = useCallback(() => {
    setInterventions([])
    setSelectedInterventionId(null)
  }, [])

  const handleSelectStation = useCallback((st) => setSelectedStationId(st.device_id), [])
  const handleClearStation = useCallback(() => setSelectedStationId(null), [])

  const noStations = !measurementsLoading && eligibleStations.length === 0

  // L'export usa gli stessi dati mostrati a schermo: si abilita solo a calcolo ML concluso
  const [exporting, setExporting] = useState(false)
  const canExport = rows.length > 0 && !simLoading && !exporting
  const handleExport = async () => {
    setExporting(true)
    try {
      // Scarica le tile della mappa di sfondo prima di generare il file (qualche secondo al massimo)
      await downloadWhatIfReport({
        generatedAt: Date.now(),
        referenceTs,
        rows,
        risk,
        summary,
        interventions,
      })
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="max-w-[1500px] mx-auto px-4 sm:px-6 py-5 space-y-5">
      <section className="flex flex-col md:flex-row md:items-end md:justify-between gap-3">
        <div className="space-y-1 max-w-3xl">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-50">
            Simulatore di interventi urbani
          </h1>
          <p className="text-sm text-slate-400 leading-relaxed">
            Piazza uno o più interventi sulla mappa, migliorativi o peggiorativi (es. cantieri): le concentrazioni
            delle stazioni vicine cambiano in base alla distanza e il modello ML ricalcola DALY e Health Risk Score.
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs text-slate-400">
          <span>
            Dati del {formatSnapshot(referenceTs)} - {eligibleStations.length}/{stations.length} stazioni attive
          </span>
          <button
            type="button"
            onClick={refresh}
            disabled={measurementsLoading}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-3 py-1.5 font-medium text-slate-200 hover:bg-slate-700 disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw size={13} className={measurementsLoading ? 'animate-spin' : ''} />
            Aggiorna dati
          </button>
          <button
            type="button"
            onClick={handleExport}
            disabled={!canExport}
            title={
              canExport
                ? 'Scarica un report HTML (stampabile in PDF) con interventi ed effetti'
                : 'Disponibile a calcolo concluso'
            }
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            <FileDown size={13} className={exporting ? 'animate-pulse' : ''} />
            {exporting ? 'Preparazione…' : 'Esporta report'}
          </button>
        </div>
      </section>

      {measurementsError && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
          <AlertTriangle size={15} /> {measurementsError}
        </div>
      )}

      {noStations && !measurementsError && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
          <AlertTriangle size={15} />
          Nessuna stazione attiva (servono coordinate, almeno un inquinante valido e una misura entro {EXPIRING_LABEL}
          dalla più recente). La simulazione non ha dati su cui lavorare.
        </div>
      )}

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-4 xl:col-span-3">
          <InterventionPanel
            selectedTypeId={selectedTypeId}
            onSelectType={setSelectedTypeId}
            interventions={interventions}
            selectedInterventionId={selectedInterventionId}
            onSelectIntervention={setSelectedInterventionId}
            onUpdateIntervention={handleUpdateIntervention}
            onRemoveIntervention={handleRemoveIntervention}
            onClearAll={handleClearAll}
            influencedCountById={influencedCountById}
          />
        </div>

        <div className="lg:col-span-8 xl:col-span-9 space-y-3">
          <WhatIfMap
            rows={rows}
            risk={risk}
            interventions={interventions}
            selectedInterventionId={selectedInterventionId}
            onSelectIntervention={setSelectedInterventionId}
            onMapClick={handleMapClick}
            selectedStationId={selectedStationId}
            onSelectStation={handleSelectStation}
            metric={metric}
            onMetricChange={setMetric}
            view={view}
            onViewChange={setView}
            loading={simLoading}
          />

          <ScenarioComparison
            rows={rows}
            risk={risk}
            summary={summary}
            selectedStationId={selectedStationId}
            onSelectStation={handleSelectStation}
            onClearStation={handleClearStation}
            hasInterventions={interventions.length > 0}
            error={simError}
          />
        </div>
      </section>
    </div>
  )
}
