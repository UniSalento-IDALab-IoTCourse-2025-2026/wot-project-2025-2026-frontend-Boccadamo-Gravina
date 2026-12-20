import { Bus, Car, ExternalLink, Flame, SlidersHorizontal, Trash2, Trees } from 'lucide-react'
import { POLLUTANT_META, POLLUTANTS } from '../../constants/pollutants'
import {
  INTERVENTION_TYPES,
  INTERVENTION_TYPES_BY_ID,
  RADIUS_LIMITS_KM,
} from '../../constants/interventions'
import { getInterventionReductions } from '../../utils/whatIf'

const ICONS = { Car, Bus, Trees, Flame, SlidersHorizontal }

function TypeIcon({ name, ...props }) {
  const Icon = ICONS[name] || SlidersHorizontal
  return <Icon {...props} />
}

function Slider({ label, value, min, max, step, format, onChange }) {
  return (
    <label className="block space-y-1">
      <span className="flex items-center justify-between text-[11px] text-slate-400">
        <span>{label}</span>
        <span className="font-semibold text-slate-100">{format(value)}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-emerald-400 cursor-pointer"
      />
    </label>
  )
}

function InterventionEditor({ intervention, influencedCount, onUpdate }) {
  const type = INTERVENTION_TYPES_BY_ID[intervention.typeId]
  const effective = getInterventionReductions(intervention)

  return (
    <div className="space-y-3 rounded-xl border border-slate-700 bg-slate-950/60 p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold text-slate-100">{type?.label}</p>
        <span
          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
            influencedCount > 0 ? 'bg-emerald-500/15 text-emerald-300' : 'bg-amber-500/15 text-amber-300'
          }`}
        >
          {influencedCount > 0 ? `${influencedCount} stazioni influenzate` : 'Nessuna stazione vicina'}
        </span>
      </div>

      <Slider
        label="Raggio d’azione σ"
        value={intervention.radiusKm}
        min={RADIUS_LIMITS_KM.min}
        max={RADIUS_LIMITS_KM.max}
        step={RADIUS_LIMITS_KM.step}
        format={(v) => `${v.toFixed(1)} km`}
        onChange={(v) => onUpdate({ radiusKm: v })}
      />
      <Slider
        label="Intensità (quota dell’effetto pieno)"
        value={intervention.intensity}
        min={0}
        max={1}
        step={0.05}
        format={(v) => `${Math.round(v * 100)}%`}
        onChange={(v) => onUpdate({ intensity: v })}
      />

      {type?.editable ? (
        <div className="space-y-2 pt-1 border-t border-slate-800">
          <p className="pt-2 text-[11px] font-semibold text-slate-300">Riduzione al centro, per inquinante</p>
          {POLLUTANTS.map((key) => (
            <Slider
              key={key}
              label={POLLUTANT_META[key].label}
              value={intervention.reductions[key]}
              min={0}
              max={0.8}
              step={0.01}
              format={(v) => `−${Math.round(v * 100)}%`}
              onChange={(v) => onUpdate({ reductions: { ...intervention.reductions, [key]: v } })}
            />
          ))}
        </div>
      ) : null}

      <div className="grid grid-cols-4 gap-1.5 pt-1">
        {POLLUTANTS.map((key) => (
          <div key={key} className="rounded-lg bg-slate-900 px-2 py-1.5 text-center">
            <p className="text-[10px] text-slate-400">{POLLUTANT_META[key].label}</p>
            <p className="text-xs font-bold text-slate-100">
              {effective[key] > 0 ? `−${Math.round(effective[key] * 100)}%` : '0%'}
            </p>
            {type?.estimated?.includes(key) && effective[key] > 0 && (
              <p className="text-[9px] text-amber-300/90">stima</p>
            )}
          </div>
        ))}
      </div>
      <p className="text-[10px] text-slate-500 leading-relaxed">
        Riduzione al centro dell’intervento. Decade con la distanza: ~61% a σ, ~14% a 2σ.
      </p>
    </div>
  )
}

export default function InterventionPanel({
  selectedTypeId,
  onSelectType,
  interventions,
  selectedInterventionId,
  onSelectIntervention,
  onUpdateIntervention,
  onRemoveIntervention,
  onClearAll,
  influencedCountById,
}) {
  const activeType = INTERVENTION_TYPES_BY_ID[selectedTypeId]
  const selected = interventions.find((iv) => iv.id === selectedInterventionId) || null

  return (
    <div className="space-y-4">
      <section className="bg-slate-900 border border-slate-800 rounded-[var(--radius-xl2)] p-4 space-y-3">
        <div>
          <h2 className="text-sm font-bold text-slate-100">1. Scegli l’intervento</h2>
          <p className="text-[11px] text-slate-400">Poi clicca sulla mappa per piazzarlo.</p>
        </div>

        <div className="grid grid-cols-1 gap-1.5">
          {INTERVENTION_TYPES.map((type) => {
            const active = type.id === selectedTypeId
            return (
              <button
                key={type.id}
                type="button"
                onClick={() => onSelectType(type.id)}
                className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition-colors cursor-pointer ${
                  active
                    ? 'border-emerald-400/60 bg-emerald-500/10'
                    : 'border-slate-800 bg-slate-950/40 hover:border-slate-700'
                }`}
              >
                <span
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
                  style={{ backgroundColor: `${type.color}26`, color: type.color }}
                >
                  <TypeIcon name={type.icon} size={15} />
                </span>
                <span className="text-xs font-semibold text-slate-100">{type.label}</span>
              </button>
            )
          })}
        </div>

        {activeType && (
          <div className="space-y-2 rounded-xl bg-slate-950/50 p-3">
            <p className="text-[11px] text-slate-300 leading-relaxed">{activeType.description}</p>
            {activeType.sources.length > 0 && (
              <ul className="space-y-1">
                {activeType.sources.map((src) => (
                  <li key={src.url}>
                    <a
                      href={src.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-start gap-1 text-[10px] text-sky-300 hover:text-sky-200 hover:underline"
                    >
                      <ExternalLink size={10} className="mt-0.5 shrink-0" />
                      <span>{src.label}</span>
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>

      <section className="bg-slate-900 border border-slate-800 rounded-[var(--radius-xl2)] p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-100">2. Interventi piazzati ({interventions.length})</h2>
          {interventions.length > 0 && (
            <button
              type="button"
              onClick={onClearAll}
              className="text-[11px] font-medium text-rose-300 hover:text-rose-200 cursor-pointer"
            >
              Rimuovi tutti
            </button>
          )}
        </div>

        {interventions.length === 0 ? (
          <p className="text-[11px] text-slate-400">
            Nessun intervento: la mappa mostra la situazione attuale.
          </p>
        ) : (
          <ul className="space-y-1.5">
            {interventions.map((iv, idx) => {
              const type = INTERVENTION_TYPES_BY_ID[iv.typeId]
              const active = iv.id === selectedInterventionId
              return (
                <li key={iv.id}>
                  <div
                    className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 ${
                      active ? 'border-slate-500 bg-slate-800' : 'border-slate-800 bg-slate-950/40'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectIntervention(iv.id)}
                      className="flex flex-1 items-center gap-2 text-left cursor-pointer"
                    >
                      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: type?.color }} />
                      <span className="text-xs text-slate-100">
                        #{idx + 1} {type?.shortLabel}
                      </span>
                      <span className="ml-auto text-[10px] text-slate-400">
                        σ {iv.radiusKm.toFixed(1)} km · {Math.round(iv.intensity * 100)}%
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveIntervention(iv.id)}
                      className="p-1 rounded text-slate-400 hover:text-rose-300 cursor-pointer"
                      aria-label="Rimuovi intervento"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        )}

        {selected && (
          <InterventionEditor
            intervention={selected}
            influencedCount={influencedCountById[selected.id] ?? 0}
            onUpdate={(patch) => onUpdateIntervention(selected.id, patch)}
          />
        )}
      </section>
    </div>
  )
}
