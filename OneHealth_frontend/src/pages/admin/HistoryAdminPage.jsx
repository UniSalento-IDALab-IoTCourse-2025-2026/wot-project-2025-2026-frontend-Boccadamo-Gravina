import { useCallback, useEffect, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import axiosInstance from '../../services/axiosInstance'
import { ENDPOINTS } from '../../constants/endpoints'
import { POLLUTANT_META } from '../../constants/pollutants'

const MEASUREMENT_WINDOWS = [
  { key: '24',  label: 'Ultime 24h',      hours: 24  },
  { key: '168', label: 'Ultimi 7 giorni', hours: 168 },
  { key: '336', label: 'Ultimi 14 giorni',hours: 336 },
  { key: '720', label: 'Ultimi 30 giorni',hours: 720 },
]

const SYMPTOM_WINDOWS = [
  { key: '7d',  label: 'Ultimi 7 giorni',  days: 7  },
  { key: '14d', label: 'Ultimi 14 giorni', days: 14 },
  { key: '30d', label: 'Ultimi 30 giorni', days: 30 },
]

// Etichette e unità prese da POLLUTANT_META (ozono in ppb)
const POLLUTANTS = [
  { key: 'no2',  color: '#f59e0b' },
  { key: 'pm25', color: '#ef4444' },
  { key: 'o3',   color: '#3b82f6' },
  { key: 'pah',  color: '#8b5cf6' },
].map((p) => ({ ...p, label: POLLUTANT_META[p.key].label, unit: POLLUTANT_META[p.key].unit }))

const SYMPTOMS = [
  { key: 'dry_cough', label: 'Tosse secca',  color: '#f59e0b' },
  { key: 'wet_cough', label: 'Tosse grassa', color: '#ef4444' },
  { key: 'wheezing',  label: 'Wheezing',     color: '#3b82f6' },
  { key: 'fatigue',   label: 'Affaticamento',color: '#8b5cf6' },
  { key: 'dyspnea',   label: 'Dispnea',      color: '#10b981' },
]

function toISODate(date) {
  return date.toISOString().slice(0, 10)
}

function dateRangeForSymptomWindow(key) {
  const days = SYMPTOM_WINDOWS.find((w) => w.key === key)?.days ?? 7
  const to = new Date()
  const from = new Date()
  from.setDate(from.getDate() - (days - 1))
  return { date_from: toISODate(from), date_to: toISODate(to) }
}

function formatBucket(bucket) {
  if (!bucket) return ''
  const d = new Date(bucket)
  return `${d.getDate().toString().padStart(2,'0')}/${(d.getMonth()+1).toString().padStart(2,'0')} ${d.getHours().toString().padStart(2,'0')}:00`
}

function formatDay(day) {
  if (!day) return ''
  const [y, m, d] = day.split('-')
  return `${d}/${m}`
}

function WindowSelector({ windows, selected, onChange }) {
  return (
    <div className="flex items-center gap-1 bg-bg-soft p-1 rounded-xl border border-line-2">
      {windows.map((w) => (
        <button
          key={w.key}
          type="button"
          onClick={() => onChange(w.key)}
          className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
            selected === w.key ? 'bg-primary text-surface' : 'text-ink-2 hover:text-ink'
          }`}
        >
          {w.label}
        </button>
      ))}
    </div>
  )
}

function ChartCard({ title, loading, error, onRefresh, children }) {
  return (
    <div className="bg-surface border border-line rounded-[var(--radius-xl2)] p-5 shadow-[var(--shadow-card)] space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-bold text-ink">{title}</h2>
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="p-1.5 rounded-lg bg-bg-soft hover:bg-accent-soft border border-line-2 text-ink-2 hover:text-secondary transition-colors disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>
      {error ? (
        <p className="text-xs text-severe bg-severe-soft/60 border border-danger/20 rounded-xl px-3 py-2">
          {error}
        </p>
      ) : loading ? (
        <div className="flex justify-center py-12">
          <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        children
      )}
    </div>
  )
}

function MeasurementsTab() {
  const [window, setWindow] = useState('24')
  const [data, setData] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [visiblePollutants, setVisiblePollutants] = useState(
    Object.fromEntries(POLLUTANTS.map((p) => [p.key, true]))
  )

  const fetch = useCallback(async (w) => {
    setLoading(true)
    setError(null)
    try {
      const hours = MEASUREMENT_WINDOWS.find((x) => x.key === w)?.hours ?? 24
      const { data: rows } = await axiosInstance.get(ENDPOINTS.data.historyMeasurements, {
        params: { hours },
      })
      setData(rows.map((r) => ({ ...r, label: formatBucket(r.bucket) })))
    } catch {
      setError('Impossibile caricare lo storico misurazioni.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { fetch(window) }, [window, fetch])

  function togglePollutant(key) {
    setVisiblePollutants((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <WindowSelector
          windows={MEASUREMENT_WINDOWS}
          selected={window}
          onChange={setWindow}
        />
        <div className="flex flex-wrap gap-2">
          {POLLUTANTS.map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => togglePollutant(p.key)}
              className={`px-3 py-1 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                visiblePollutants[p.key]
                  ? 'text-surface border-transparent'
                  : 'bg-bg-soft text-ink-3 border-line-2'
              }`}
              style={visiblePollutants[p.key] ? { backgroundColor: p.color, borderColor: p.color } : {}}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <ChartCard
        title="Andamento inquinanti (media oraria — tutti i sensori)"
        loading={loading}
        error={error}
        onRefresh={() => fetch(window)}
      >
        {data.length === 0 ? (
          <p className="text-xs text-ink-3 text-center py-8">Nessun dato disponibile per il periodo selezionato.</p>
        ) : (
          <ResponsiveContainer width="100%" height={340}>
            <LineChart data={data} margin={{ top: 4, right: 16, bottom: 4, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-line-2)" />
              <XAxis dataKey="label" tick={{ fontSize: 10 }} interval="preserveStartEnd" />
              <YAxis tick={{ fontSize: 10 }} width={40} />
              <Tooltip
                contentStyle={{ fontSize: 11, borderRadius: 8 }}
                formatter={(value, name) => {
                  const p = POLLUTANTS.find((x) => x.key === name)
                  return [`${value} ${p?.unit ?? ''}`, p?.label ?? name]
                }}
              />
              <Legend
                formatter={(value) => POLLUTANTS.find((p) => p.key === value)?.label ?? value}
                wrapperStyle={{ fontSize: 11 }}
              />
              {POLLUTANTS.filter((p) => visiblePollutants[p.key]).map((p) => (
                <Line
                  key={p.key}
                  type="monotone"
                  dataKey={p.key}
                  stroke={p.color}
                  dot={false}
                  strokeWidth={2}
                  connectNulls
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        )}
      </ChartCard>
    </div>
  )
}

function SymptomsTab() {
  const [window, setWindow] = useState('7d')
  const [mode, setMode] = useState('burden') // 'burden' | 'per_symptom'
  const [data, setData] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const fetch = useCallback(async (w) => {
    setLoading(true)
    setError(null)
    try {
      const { date_from, date_to } = dateRangeForSymptomWindow(w)
      const { data: rows } = await axiosInstance.get(ENDPOINTS.data.historyQuestionnaire, {
        params: { date_from, date_to },
      })
      setData(rows.map((r) => ({ ...r, label: formatDay(r.day) })))
    } catch {
      setError('Impossibile caricare lo storico sintomi.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { fetch(window) }, [window, fetch])

  const lines = mode === 'burden'
    ? [{ key: 'symptom_burden', label: 'Symptom Burden', color: '#6366f1' }]
    : SYMPTOMS

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <WindowSelector
          windows={SYMPTOM_WINDOWS}
          selected={window}
          onChange={setWindow}
        />
        <div className="flex items-center gap-1 bg-bg-soft p-1 rounded-xl border border-line-2">
          {[
            { key: 'burden',      label: 'Symptom Burden' },
            { key: 'per_symptom', label: 'Per sintomo'    },
          ].map((m) => (
            <button
              key={m.key}
              type="button"
              onClick={() => setMode(m.key)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                mode === m.key ? 'bg-primary text-surface' : 'text-ink-2 hover:text-ink'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <ChartCard
        title={
          mode === 'burden'
            ? 'Symptom Burden giornaliero (media su tutte le domande)'
            : 'Andamento per sintomo (media giornaliera)'
        }
        loading={loading}
        error={error}
        onRefresh={() => fetch(window)}
      >
        {data.length === 0 ? (
          <p className="text-xs text-ink-3 text-center py-8">Nessun dato disponibile per il periodo selezionato.</p>
        ) : (
          <ResponsiveContainer width="100%" height={340}>
            <LineChart data={data} margin={{ top: 4, right: 16, bottom: 4, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-line-2)" />
              <XAxis dataKey="label" tick={{ fontSize: 10 }} />
              <YAxis domain={[1, 5]} tick={{ fontSize: 10 }} width={30} />
              <Tooltip
                contentStyle={{ fontSize: 11, borderRadius: 8 }}
                formatter={(value, name) => {
                  const s = lines.find((x) => x.key === name)
                  return [value, s?.label ?? name]
                }}
              />
              <Legend
                formatter={(value) => lines.find((l) => l.key === value)?.label ?? value}
                wrapperStyle={{ fontSize: 11 }}
              />
              {lines.map((l) => (
                <Line
                  key={l.key}
                  type="monotone"
                  dataKey={l.key}
                  stroke={l.color}
                  dot={false}
                  strokeWidth={2}
                  connectNulls
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        )}
      </ChartCard>
    </div>
  )
}

const TABS = [
  { key: 'measurements', label: 'Inquinanti' },
  { key: 'symptoms',     label: 'Sintomi'    },
]

export default function HistoryAdminPage() {
  const [activeTab, setActiveTab] = useState('measurements')

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <section className="bg-surface border border-line rounded-[var(--radius-xl2)] p-5 sm:p-6 shadow-[var(--shadow-card-sm)]">
        <h1 className="text-xl sm:text-2xl font-bold text-ink tracking-tight">
          Storico Dati
        </h1>
        <p className="text-sm text-ink-2 mt-1">
          Andamento nel tempo degli inquinanti rilevati dai sensori e dei sintomi auto-segnalati dai cittadini.
        </p>
      </section>

      <div className="flex gap-1 bg-bg-soft p-1 rounded-xl border border-line-2 w-fit">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setActiveTab(t.key)}
            className={`px-5 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
              activeTab === t.key ? 'bg-primary text-surface' : 'text-ink-2 hover:text-ink'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {activeTab === 'measurements' ? <MeasurementsTab /> : <SymptomsTab />}
    </div>
  )
}
