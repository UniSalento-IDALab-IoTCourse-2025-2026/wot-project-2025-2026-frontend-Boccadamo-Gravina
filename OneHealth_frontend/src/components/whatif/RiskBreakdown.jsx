import { POLLUTANT_META } from '../../constants/pollutants'
import { DEFAULT_DALY_CAP } from '../../hooks/useHealthRisk'
import { getStationDisplayName } from '../../utils/airQualityScale'
import { buildDalyBreakdown, formatPct, percentChange } from '../../utils/whatIf'

const POLLUTANT_COLORS = {
  pm25: '#f97316',
  no2: '#38bdf8',
  o3: '#a78bfa',
  pah: '#f472b6',
}

function StackedBar({ label, breakdown }) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px]">
        <span className="font-semibold text-slate-300">{label}</span>
        <span className="text-slate-400">{breakdown.total.toFixed(0)} DALY</span>
      </div>
      <div className="flex h-4 w-full overflow-hidden rounded-md bg-slate-800">
        {breakdown.items
          .filter((it) => it.share > 0)
          .map((it) => (
            <div
              key={it.key}
              style={{ width: `${it.share}%`, backgroundColor: POLLUTANT_COLORS[it.key] }}
              title={`${POLLUTANT_META[it.key].label}: ${it.share.toFixed(1)}%`}
            />
          ))}
      </div>
    </div>
  )
}

export default function RiskBreakdown({ rows, risk, selectedStationId, onShowNetwork }) {
  const selectedRow = rows.find((r) => r.device_id === selectedStationId)
  const selectedEntry = selectedRow ? risk[selectedRow.device_id] : null
  const isStation = Boolean(selectedEntry)

  const entries = isStation ? [selectedEntry] : rows.map((r) => risk[r.device_id]).filter(Boolean)
  const before = buildDalyBreakdown(entries.map((e) => e.baseline))
  const after = buildDalyBreakdown(entries.map((e) => e.scenario))

  const title = isStation ? getStationDisplayName(selectedRow.station) : 'Intera rete (somma delle stazioni)'

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-3 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-xs font-semibold text-slate-300">Da cosa dipende il rischio</p>
          <p className="text-[11px] text-slate-400">{title}</p>
        </div>
        {isStation ? (
          <button
            type="button"
            onClick={onShowNetwork}
            className="text-[11px] font-medium text-sky-300 hover:text-sky-200 cursor-pointer"
          >
            Mostra intera rete
          </button>
        ) : (
          <span className="text-[10px] text-slate-500">Clicca una stazione per il dettaglio</span>
        )}
      </div>

      {selectedRow && !selectedRow.riskEligible && (
        <p className="rounded-lg bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-200">
          {getStationDisplayName(selectedRow.station)} non entra nel calcolo del rischio: mancano{' '}
          {selectedRow.missingRiskPollutants.map((k) => POLLUTANT_META[k].label).join(', ')}. Qui sotto la rete intera.
        </p>
      )}

      {entries.length === 0 ? (
        <p className="py-6 text-center text-xs text-slate-500">Nessun risultato ML disponibile.</p>
      ) : (
        <>
          <div className="space-y-2">
            <StackedBar label="Prima" breakdown={before} />
            <StackedBar label="Dopo" breakdown={after} />
          </div>

          <table className="w-full text-[11px]">
            <thead className="text-slate-500">
              <tr>
                <th className="py-1 text-left font-semibold">Inquinante</th>
                <th className="py-1 text-right font-semibold">Quota prima → dopo</th>
                <th className="py-1 text-right font-semibold">DALY prima → dopo</th>
                <th className="py-1 text-right font-semibold">Δ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 text-slate-200">
              {before.items.map((it, idx) => {
                const afterItem = after.items[idx]
                const pct = percentChange(it.daly, afterItem.daly)
                return (
                  <tr key={it.key}>
                    <td className="py-1.5">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2 w-2 rounded-sm" style={{ backgroundColor: POLLUTANT_COLORS[it.key] }} />
                        {POLLUTANT_META[it.key].label}
                      </span>
                    </td>
                    <td className="py-1.5 text-right font-semibold">{it.share.toFixed(1)}% → {afterItem.share.toFixed(1)}%</td>
                    <td className="py-1.5 text-right text-slate-400">
                      {it.daly.toFixed(1)} → {afterItem.daly.toFixed(1)}
                    </td>
                    <td
                      className={`py-1.5 text-right ${
                        pct == null || Math.abs(pct) < 0.05
                          ? 'text-slate-400'
                          : pct < 0
                            ? 'text-emerald-300'
                            : 'text-rose-300'
                      }`}
                    >
                      {formatPct(pct)}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>

          <p className="text-[10px] leading-relaxed text-slate-500">
            Il modello stima i DALY (anni di vita persi o vissuti con malattia) separatamente per ogni inquinante e li
            somma; lo score è quella somma rapportata a {DEFAULT_DALY_CAP} DALY (= 100). Un inquinante che cambia molto
            in concentrazione può pesare poco sullo score se la sua quota di DALY è piccola. Il PAH è misurato e
            simulato ma non entra nel rischio: il modello disponibile non è addestrato su questo inquinante.
          </p>
        </>
      )}
    </div>
  )
}
