import { useCallback, useEffect, useState } from 'react'
import { BarChart2, HeartPulse, RefreshCw, TrendingUp, Users } from 'lucide-react'
import axiosInstance from '../../services/axiosInstance'
import { ENDPOINTS } from '../../constants/endpoints'

const WINDOWS = [
  { key: '7d',  label: 'Ultimi 7 giorni',  days: 7  },
  { key: '14d', label: 'Ultimi 14 giorni', days: 14 },
  { key: '30d', label: 'Ultimi 30 giorni', days: 30 },
]

function toISODate(date) {
  return date.toISOString().slice(0, 10)
}

function dateRangeForWindow(key) {
  const days = WINDOWS.find((w) => w.key === key)?.days ?? 7
  const to = new Date()
  const from = new Date()
  from.setDate(from.getDate() - (days - 1))
  return { date_from: toISODate(from), date_to: toISODate(to) }
}

const QUESTION_LABELS = {
  dry_cough: 'Tosse secca',
  wet_cough: 'Tosse grassa',
  wheezing:  'Wheezing',
  fatigue:   'Affaticamento',
  dyspnea:   'Dispnea',
}

export default function HealthKpiPanel() {
  const [selectedWindow, setSelectedWindow] = useState('7d')
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const fetchStats = useCallback(async (window) => {
    setLoading(true)
    setError(null)
    try {
      const { date_from, date_to } = dateRangeForWindow(window)
      const { data } = await axiosInstance.get(ENDPOINTS.data.questionnaireStats, {
        params: { date_from, date_to },
      })
      setStats(data)
    } catch {
      setError('Impossibile caricare i dati sanitari aggregati.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchStats(selectedWindow)
  }, [selectedWindow, fetchStats])

  function handleChangeWindow(key) {
    setSelectedWindow(key)
  }

  const topQuestion = stats?.most_symptomatic_question
    ? QUESTION_LABELS[stats.most_symptomatic_question] ?? stats.most_symptomatic_question
    : null

  return (
    <div className="bg-surface border border-line rounded-[var(--radius-xl2)] p-5 shadow-[var(--shadow-card)] space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <HeartPulse size={17} className="text-primary" />
          <div>
            <h2 className="text-base font-bold text-ink">Sorveglianza Sanitaria Aggregata</h2>
            <p className="text-xs text-ink-2">
              Incidenza sintomi respiratori auto-segnalati (dati anonimizzati)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => fetchStats(selectedWindow)}
            disabled={loading}
            className="p-1.5 rounded-lg bg-bg-soft hover:bg-accent-soft border border-line-2 text-ink-2 hover:text-secondary transition-colors disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
          </button>

          <div className="flex items-center gap-1 bg-bg-soft p-1 rounded-xl border border-line-2">
            {WINDOWS.map((w) => (
              <button
                key={w.key}
                type="button"
                onClick={() => handleChangeWindow(w.key)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  selectedWindow === w.key
                    ? 'bg-primary text-surface'
                    : 'text-ink-2 hover:text-ink'
                }`}
              >
                {w.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Error */}
      {error && (
        <p className="text-xs text-severe bg-severe-soft/60 border border-danger/20 rounded-xl px-3 py-2">
          {error}
        </p>
      )}

      {/* KPI Cards */}
      {!error && (
        <div className="flex flex-wrap items-stretch gap-3">
          <div className="px-4 py-3 rounded-xl bg-bg-soft border border-line-2 min-w-[120px]">
            <span className="text-xs text-ink-2">Questionari raccolti</span>
            <div className="flex items-center gap-1.5 mt-1">
              <p className="text-2xl font-bold text-ink">
                {loading ? '—' : (stats?.total_submissions ?? 0)}
              </p>
              <Users size={18} className="text-primary" />
            </div>
          </div>

          <div className="px-4 py-3 rounded-xl bg-bg-soft border border-line-2 min-w-[140px]">
            <span className="text-xs text-ink-2">Symptom Burden</span>
            <div className="flex items-center gap-1.5 mt-1">
              <p className="text-2xl font-bold text-ink">
                {loading ? '—' : (stats?.symptom_burden != null ? stats.symptom_burden.toFixed(2) : '—')}
              </p>
              <TrendingUp size={18} className="text-primary" />
            </div>
            <p className="text-[11px] text-ink-3 mt-0.5">media su scala 1–5</p>
          </div>

          {topQuestion && (
            <div className="px-4 py-3 rounded-xl bg-bg-soft border border-line-2 min-w-[160px]">
              <span className="text-xs text-ink-2">Sintomo prevalente</span>
              <div className="flex items-center gap-1.5 mt-1">
                <p className="text-sm font-bold text-ink">{topQuestion}</p>
                <BarChart2 size={18} className="text-primary shrink-0" />
              </div>
              <p className="text-[11px] text-ink-3 mt-0.5">avg score più alto nel periodo</p>
            </div>
          )}
        </div>
      )}

      {/* Distribuzione punteggi per domanda */}
      {!error && stats?.questions?.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-semibold text-ink-2 uppercase tracking-wide">
            Distribuzione risposte per sintomo
          </p>
          <div className="space-y-3">
            {stats.questions.map((q) => {
              const label = QUESTION_LABELS[q.question_id] ?? q.question_id
              const total = q.response_count || 1
              const scores = [1, 2, 3, 4, 5].map((s) => ({
                score: s,
                count: q[`score_${s}`] ?? 0,
                pct: Math.round(((q[`score_${s}`] ?? 0) / total) * 100),
              }))
              const colorMap = {
                1: 'bg-success',
                2: 'bg-success/60',
                3: 'bg-warning',
                4: 'bg-orange-400',
                5: 'bg-danger',
              }

              return (
                <div key={q.question_id}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-semibold text-ink">{label}</span>
                    <span className="text-[11px] text-ink-3">
                      avg {Number(q.avg_score).toFixed(2)} · {q.response_count} risposte
                    </span>
                  </div>
                  <div className="flex h-4 rounded-lg overflow-hidden gap-px">
                    {scores.map(({ score, pct }) =>
                      pct > 0 ? (
                        <div
                          key={score}
                          title={`${SCORE_LABELS[score]}: ${pct}%`}
                          style={{ width: `${pct}%` }}
                          className={`${colorMap[score]} transition-all`}
                        />
                      ) : null
                    )}
                  </div>
                  <div className="flex justify-between mt-0.5 text-[10px] text-ink-3 px-0.5">
                    <span>Per niente</span>
                    <span>Moltissimo</span>
                  </div>
                </div>
              )
            })}
          </div>

          {/* Legenda */}
          <div className="flex flex-wrap gap-3 pt-1">
            {[1,2,3,4,5].map((s) => (
              <div key={s} className="flex items-center gap-1">
                <div className={`w-2.5 h-2.5 rounded-sm ${['bg-success','bg-success/60','bg-warning','bg-orange-400','bg-danger'][s-1]}`} />
                <span className="text-[10px] text-ink-3">{s} – {SCORE_LABELS[s]}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {!error && !loading && stats?.total_submissions === 0 && (
        <p className="text-xs text-ink-3 text-center py-2">
          Nessun questionario raccolto nel periodo selezionato.
        </p>
      )}
    </div>
  )
}

const SCORE_LABELS = {
  1: 'Per niente',
  2: 'Poco',
  3: 'Abbastanza',
  4: 'Molto',
  5: 'Moltissimo',
}
