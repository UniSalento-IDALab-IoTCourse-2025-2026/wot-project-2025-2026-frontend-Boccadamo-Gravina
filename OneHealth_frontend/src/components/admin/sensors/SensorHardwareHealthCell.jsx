import { useState } from 'react'
import { AlertCircle, CheckCircle2, ChevronDown, ChevronUp, HelpCircle } from 'lucide-react'

export default function SensorHardwareHealthCell({ entries = [], overall = 'UNKNOWN' }) {
  const [expanded, setExpanded] = useState(false)

  if (overall === 'UNKNOWN' || entries.length === 0) {
    return (
      <span className="inline-flex items-center gap-1 text-xs text-ink-3">
        <HelpCircle size={13} className="shrink-0" />
        <span>N/D</span>
      </span>
    )
  }

  if (overall === 'OK') {
    return (
      <div className="space-y-1">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-success-soft text-success">
          <CheckCircle2 size={13} className="shrink-0" />
          OK ({entries.length}/{entries.length})
        </span>
        <p className="text-[11px] text-ink-3">
          {entries.map((e) => e.key).join(', ')}
        </p>
      </div>
    )
  }

  const okCount = entries.filter((e) => e.isOk).length

  return (
    <div className="space-y-1.5">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-severe-soft text-severe hover:opacity-90 transition-opacity cursor-pointer"
      >
        <AlertCircle size={13} className="shrink-0" />
        <span>
          Danneggiati ({okCount}/{entries.length} OK)
        </span>
        {expanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
      </button>

      {/* Dettaglio sempre visibile per sensori KO e espandibile per tutti */}
      <div className="flex flex-wrap gap-1">
        {entries.map((entry) => {
          if (!entry.isOk) {
            return (
              <span
                key={entry.key}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-severe-soft text-severe border border-danger/25"
              >
                {entry.key}: {entry.rawState}
              </span>
            )
          }

          if (!expanded) return null

          return (
            <span
              key={entry.key}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-success-soft text-success"
            >
              {entry.key}: {entry.rawState}
            </span>
          )
        })}
      </div>
    </div>
  )
}