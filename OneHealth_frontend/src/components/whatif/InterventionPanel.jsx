import {
  Bus,
  Car,
  Construction,
  ExternalLink,
  Flame,
  HardHat,
  SlidersHorizontal,
  Trash2,
  Trees,
} from 'lucide-react'
import { POLLUTANT_META, POLLUTANTS } from '../../constants/pollutants'
import {
  CUSTOM_CHANGE_LIMITS,
  EFFECT_FORMULA_TEXT,
  INTERVENTION_CATEGORIES,
  INTERVENTION_TYPES,
  INTERVENTION_TYPES_BY_ID,
  RADIUS_LIMITS_KM,
} from '../../constants/interventions'
import { getInterventionChanges } from '../../utils/whatIf'

const ICONS = { Car, Bus, Trees, Flame, HardHat, Construction, SlidersHorizontal }

const DESCRIPTION_MAX_LENGTH = 200

function TypeIcon({ name, ...props }) {
  const Icon = ICONS[name] || SlidersHorizontal
  return <Icon {...props} />
}

function formatChange(value) {
  const pct = Math.round(value * 100)
  if (pct === 0) return '0%'
  return `${pct > 0 ? '+' : '−'}${Math.abs(pct)}%`
}

function changeClass(value) {
  if (Math.round(value * 100) === 0) return 'text-slate-400'
  return value < 0 ? 'text-emerald-300' : 'text-rose-300'
}

function Slider({ label, help, value, min, max, step, format, onChange }) {
  return (
    <label className="block space-y-1">
      <span className="flex items-center justify-between text-[11px] text-slate-300">
        <span className="font-medium">{label}</span>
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
      {help && <span className="block text-[10px] leading-relaxed text-slate-500">{help}</span>}
    </label>
  )
}

function ChangesGrid({ changes, estimated = [] }) {
  const hasEstimated = POLLUTANTS.some((key) => estimated.includes(key) && changes[key] !== 0)
  return (
    <div className="space-y-1.5">
      <div className="grid grid-cols-4 gap-1.5">
        {POLLUTANTS.map((key) => {
          const isEstimated = estimated.includes(key) && changes[key] !== 0
          return (
            <div key={key} className="rounded-lg bg-slate-900 px-2 py-1.5 text-center">
              <p className="text-[10px] text-slate-400">{POLLUTANT_META[key].label}</p>
              <p className={`text-xs font-bold ${changeClass(changes[key])}`}>
                {formatChange(changes[key])}
                {isEstimated && <span className="text-amber-300">*</span>}
              </p>
            </div>
          )
        })}
      </div>
      {hasEstimated && (
        <p className="text-[10px] leading-relaxed text-slate-500">
          <span className="text-amber-300">*</span> Valore stimato: le fonti citate non misurano direttamente questo inquinante.
        </p>
      )}
    </div>
  )
}

function InterventionEditor({ intervention, influencedCount, onUpdate }) {
  const type = INTERVENTION_TYPES_BY_ID[intervention.typeId]
  const effective = getInterventionChanges(intervention)
  const isWorsening = type?.category === 'worsen'

  return (
    <div className="space-y-3 rounded-xl border border-slate-700 bg-slate-950/60 p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold text-slate-100">{type?.label}</p>
        <span
          className={`shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded-full ${
            influencedCount > 0 ? 'bg-emerald-500/15 text-emerald-300' : 'bg-amber-500/15 text-amber-300'
          }`}
        >
          {influencedCount > 0 ? `${influencedCount} stazioni coinvolte` : 'Nessuna stazione vicina'}
        </span>
      </div>

      <label className="block space-y-1">
        <span className="flex items-center justify-between text-[11px] text-slate-300">
          <span className="font-medium">{type?.editable ? 'Descrizione' : 'Note (facoltative)'}</span>
          <span className="text-[10px] text-slate-500">
            {(intervention.description || '').length}/{DESCRIPTION_MAX_LENGTH}
          </span>
        </span>
        <textarea
          rows={2}
          maxLength={DESCRIPTION_MAX_LENGTH}
          value={intervention.description || ''}
          onChange={(e) => onUpdate({ description: e.target.value })}
          placeholder={
            type?.editable
              ? 'Es. chiusura di via Taranto per rifacimento fognature, 3 settimane'
              : 'Es. ZTL nel centro storico nelle ore serali'
          }
          className="w-full resize-y rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-600 focus:border-emerald-400/60 focus:outline-none"
        />
        {type?.editable && !intervention.description?.trim() && (
          <span className="block text-[10px] leading-relaxed text-amber-300/90">
            Consigliata: senza descrizione, nel report esportato comparirà solo “Personalizzato”.
          </span>
        )}
      </label>

      <Slider
        label="Raggio d’azione"
        value={intervention.radiusKm}
        min={RADIUS_LIMITS_KM.min}
        max={RADIUS_LIMITS_KM.max}
        step={RADIUS_LIMITS_KM.step}
        format={(v) => `${v.toFixed(1)} km`}
        onChange={(v) => onUpdate({ radiusKm: v })}
        help="Quanto spazio è richiesto affinchè gli effetti dell'intervento si riducano al 60%. Nella mappa, sul cerchio pieno l’effetto è ancora circa il 60% di quello al centro; sul cerchio tratteggiato (doppia distanza) scende sotto il 15%; oltre è trascurabile."
      />
      <Slider
        label="Intensità"
        value={intervention.intensity}
        min={0}
        max={1}
        step={0.05}
        format={(v) => `${Math.round(v * 100)}%`}
        onChange={(v) => onUpdate({ intensity: v })}
        help={
          isWorsening
            ? '100% = lavori a pieno regime, come nei casi delle fonti. 50% = metà dell’effetto (es. cantiere aperto solo alcuni giorni o in parte).'
            : '100% = intervento completo, come nei casi delle fonti. 50% = metà dell’effetto (es. ZTL attiva solo in alcune fasce orarie).'
        }
      />

      {type?.editable && (
        <div className="space-y-2 border-t border-slate-800 pt-2">
          <p className="text-[11px] font-semibold text-slate-300">Variazione al centro, per inquinante</p>
          <p className="text-[10px] leading-relaxed text-slate-500">
            Verso sinistra la concentrazione scende (intervento migliorativo), verso destra sale (lavori, disagi).
            È l’effetto pieno, prima di raggio e intensità.
          </p>
          {POLLUTANTS.map((key) => (
            <Slider
              key={key}
              label={POLLUTANT_META[key].label}
              value={intervention.changes[key]}
              min={CUSTOM_CHANGE_LIMITS.min}
              max={CUSTOM_CHANGE_LIMITS.max}
              step={CUSTOM_CHANGE_LIMITS.step}
              format={formatChange}
              onChange={(v) => onUpdate({ changes: { ...intervention.changes, [key]: v } })}
            />
          ))}
        </div>
      )}

      <div className="space-y-1.5 border-t border-slate-800 pt-2">
        <p className="text-[11px] font-semibold text-slate-300">
          Effetto al centro con l’intensità scelta
        </p>
        <ChangesGrid changes={effective} estimated={type?.estimated} />
      </div>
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

        {INTERVENTION_CATEGORIES.map((cat) => (
          <div key={cat.id} className="space-y-1.5">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">{cat.label}</p>
            {INTERVENTION_TYPES.filter((t) => t.category === cat.id && !t.editable).map((type) => (
              <TypeButton
                key={type.id}
                type={type}
                active={type.id === selectedTypeId}
                onClick={() => onSelectType(type.id)}
              />
            ))}
          </div>
        ))}
        <div className="space-y-1.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Su misura</p>
          {INTERVENTION_TYPES.filter((t) => t.editable).map((type) => (
            <TypeButton
              key={type.id}
              type={type}
              active={type.id === selectedTypeId}
              onClick={() => onSelectType(type.id)}
            />
          ))}
        </div>

        {activeType && (
          <div className="space-y-2.5 rounded-xl bg-slate-950/50 p-3">
            <p className="text-[11px] text-slate-300 leading-relaxed">{activeType.description}</p>
            {!activeType.editable && (
              <>
                <p className="text-[10px] font-semibold text-slate-400">Effetto pieno al centro</p>
                <ChangesGrid changes={activeType.changes} estimated={activeType.estimated} />
              </>
            )}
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

        <details className="group rounded-xl border border-slate-800 bg-slate-950/40 px-3 py-2">
          <summary className="cursor-pointer text-[11px] font-semibold text-slate-300 marker:text-slate-500">
            Come viene calcolato l’effetto
          </summary>
          <p className="mt-2 text-[11px] leading-relaxed text-slate-400">{EFFECT_FORMULA_TEXT}</p>
        </details>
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
                      className="flex min-w-0 flex-1 items-center gap-2 text-left cursor-pointer"
                    >
                      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: type?.color }} />
                      <span className="min-w-0">
                        <span className="block text-xs text-slate-100">
                          #{idx + 1} {type?.shortLabel}
                        </span>
                        {iv.description?.trim() && (
                          <span className="block truncate text-[10px] text-slate-400" title={iv.description}>
                            {iv.description}
                          </span>
                        )}
                      </span>
                      <span className="ml-auto shrink-0 text-[10px] text-slate-400">
                        {iv.radiusKm.toFixed(1)} km - {Math.round(iv.intensity * 100)}%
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

function TypeButton({ type, active, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition-colors cursor-pointer ${
        active ? 'border-emerald-400/60 bg-emerald-500/10' : 'border-slate-800 bg-slate-950/40 hover:border-slate-700'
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
}
