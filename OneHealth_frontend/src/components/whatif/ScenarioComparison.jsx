import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { POLLUTANT_META, POLLUTANTS } from '../../constants/pollutants'
import { classifyRiskScore, getStationDisplayName } from '../../utils/airQualityScale'
import { formatPct, percentChange } from '../../utils/whatIf'
import RiskBreakdown from './RiskBreakdown'

function pctClass(pct) {
  if (pct == null || Math.abs(pct) < 0.05) return 'text-slate-400'
  return pct < 0 ? 'text-emerald-300' : 'text-rose-300'
}

function fmt(value, decimals = 1) {
  return value == null || !Number.isFinite(Number(value)) ? '--' : Number(value).toFixed(decimals)
}

function KpiCard({ label, before, after, delta, deltaClass, hint }) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-3 space-y-1">
      <p className="text-[11px] text-slate-400">{label}</p>
      <p className="text-sm font-bold text-slate-100">
        {before} <span className="text-slate-500 font-normal">→</span> {after}
      </p>
      <p className={`text-xs font-semibold ${deltaClass}`}>{delta}</p>
      {hint && <p className="text-[10px] text-slate-500">{hint}</p>}
    </div>
  )
}

function RiskBadge({ score }) {
  if (score == null) return <span className="text-slate-500">--</span>
  const info = classifyRiskScore(score)
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: info.hex }} />
      {fmt(score)}
    </span>
  )
}

export default function ScenarioComparison({
  rows,
  risk,
  summary,
  selectedStationId,
  onSelectStation,
  onClearStation,
  hasInterventions,
  error,
}) {
  const scoreDelta =
    summary.meanScoreBefore != null && summary.meanScoreAfter != null
      ? summary.meanScoreAfter - summary.meanScoreBefore
      : null

  const chartData = rows
    .filter((r) => risk[r.device_id])
    .map((r) => ({
      name: getStationDisplayName(r.station),
      Prima: risk[r.device_id].baseline.score,
      Dopo: risk[r.device_id].scenario.score,
    }))

  const partialCount = summary.stationsTotal - summary.stationsRiskEligible

  return (
    <section className="bg-slate-900 border border-slate-800 rounded-[var(--radius-xl2)] p-4 sm:p-5 space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-slate-100">Confronto prima / dopo</h2>
          <p className="text-[11px] text-slate-400">
            {hasInterventions
              ? 'Effetto stimato degli interventi sulle stazioni attive.'
              : 'Nessun intervento piazzato: prima e dopo coincidono.'}
          </p>
        </div>
        {error && <p className="text-xs font-medium text-rose-300">Servizio ML: {error}</p>}
      </div>

      <div className="grid grid-cols-2 xl:grid-cols-2 gap-2.5">
        <KpiCard
          label="Health Risk Score medio"
          before={fmt(summary.meanScoreBefore)}
          after={fmt(summary.meanScoreAfter)}
          delta={scoreDelta == null ? '--' : `${scoreDelta > 0 ? '+' : ''}${scoreDelta.toFixed(1)} punti`}
          deltaClass={pctClass(scoreDelta)}
          hint={`Su ${summary.stationsRiskEligible} stazioni con tutti i sensori`}
        />
        <KpiCard
          label="DALY stimati (somma stazioni)"
          before={fmt(summary.totalDalyBefore, 0)}
          after={fmt(summary.totalDalyAfter, 0)}
          delta={formatPct(summary.dalyPct)}
          deltaClass={pctClass(summary.dalyPct)}
        />
      </div>

      <div>
        <p className="mb-2 text-xs font-semibold text-slate-300">Media della rete per inquinante</p>
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-2.5">
          {POLLUTANTS.map((key) => {
            const p = summary.pollutants[key]
            const meta = POLLUTANT_META[key]
            const decimals = key === 'pah' ? 3 : 1
            return (
              <KpiCard
                key={key}
                label={`${meta.label} (${meta.unit})`}
                before={fmt(p.before, decimals)}
                after={fmt(p.after, decimals)}
                delta={formatPct(p.pct)}
                deltaClass={pctClass(p.pct)}
                hint={`Riferimento ${meta.whoLimit} ${meta.unit}`}
              />
            )
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 2xl:grid-cols-2 gap-4">
        <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-3">
          <p className="mb-2 text-xs font-semibold text-slate-300">Health Risk Score per stazione</p>
          {chartData.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-500">Nessun risultato ML disponibile.</p>
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={chartData} margin={{ top: 4, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="name" tick={{ fill: '#94a3b8', fontSize: 10 }} interval={0} />
                <YAxis domain={[0, 100]} tick={{ fill: '#94a3b8', fontSize: 10 }} />
                <Tooltip
                  contentStyle={{ background: '#0f172a', border: '1px solid #334155', borderRadius: 8, fontSize: 12 }}
                  labelStyle={{ color: '#e2e8f0' }}
                  formatter={(v) => Number(v).toFixed(1)}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="Prima" fill="#64748b" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Dopo" fill="#34d399" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        <RiskBreakdown
          rows={rows}
          risk={risk}
          selectedStationId={selectedStationId}
          onShowNetwork={onClearStation}
        />
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-800">
        <table className="w-full text-xs">
          <thead className="bg-slate-950/60 text-[11px] text-slate-400">
            <tr>
              <th className="px-3 py-2 text-left font-semibold">Stazione</th>
              <th className="px-3 py-2 text-right font-semibold">Score prima</th>
              <th className="px-3 py-2 text-right font-semibold">Score dopo</th>
              <th className="px-3 py-2 text-right font-semibold">Δ DALY</th>
              {POLLUTANTS.map((key) => (
                <th key={key} className="px-3 py-2 text-right font-semibold">
                  Δ {POLLUTANT_META[key].label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {rows.map((r) => {
              const entry = risk[r.device_id]
              const dalyPct = entry ? percentChange(entry.baseline.totalDaly, entry.scenario.totalDaly) : null
              const isSelected = r.device_id === selectedStationId
              return (
                <tr
                  key={r.device_id}
                  onClick={() => onSelectStation(r.station)}
                  className={`cursor-pointer text-slate-200 transition-colors ${
                    isSelected ? 'bg-slate-800' : 'hover:bg-slate-800/50'
                  }`}
                >
                  <td className="px-3 py-2">
                    <span className="font-medium">{getStationDisplayName(r.station)}</span>
                    {!r.isInfluenced && <span className="ml-1.5 text-[10px] text-slate-500">fuori area</span>}
                    {!r.riskEligible && (
                      <span
                        className="ml-1.5 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-300"
                        title={`Mancano: ${r.missingPollutants.map((k) => POLLUTANT_META[k].label).join(', ')}`}
                      >
                        sensori incompleti
                      </span>
                    )}
                  </td>
                  {r.riskEligible ? (
                    <>
                      <td className="px-3 py-2 text-right"><RiskBadge score={entry?.baseline.score} /></td>
                      <td className="px-3 py-2 text-right"><RiskBadge score={entry?.scenario.score} /></td>
                      <td className={`px-3 py-2 text-right font-semibold ${pctClass(dalyPct)}`}>{formatPct(dalyPct)}</td>
                    </>
                  ) : (
                    <td colSpan={3} className="px-3 py-2 text-center text-[11px] text-slate-500">
                      non nel calcolo del rischio
                    </td>
                  )}
                  {POLLUTANTS.map((key) => {
                    if (r.baseline[key] == null) {
                      return (
                        <td key={key} className="px-3 py-2 text-right text-slate-600" title="Sensore assente o non valido">
                          n.d.
                        </td>
                      )
                    }
                    const pct = percentChange(r.baseline[key], r.scenario[key])
                    const decimals = key === 'pah' ? 3 : 1
                    return (
                      <td
                        key={key}
                        className={`px-3 py-2 text-right ${pctClass(pct)}`}
                        title={`${fmt(r.baseline[key], decimals)} → ${fmt(r.scenario[key], decimals)} ${POLLUTANT_META[key].unit}`}
                      >
                        {formatPct(pct)}
                      </td>
                    )
                  })}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}
