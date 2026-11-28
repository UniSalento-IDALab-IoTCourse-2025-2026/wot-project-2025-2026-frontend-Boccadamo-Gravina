import { Clock, Gauge, RefreshCw } from 'lucide-react'
import ServiceHealthBadge from './ServiceHealthBadge'

export default function ServiceHealthRow({ service, isChecking, onRetry }) {
  return (
    <div className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 hover:bg-bg-soft/60 transition-colors">
      <div className="space-y-0.5 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-bold text-sm text-ink">{service.name}</span>
          {service.probeHint && (
            <span className="text-[11px] font-mono text-ink-3 bg-bg-soft border border-line-2 px-2 py-0.5 rounded-md">
              {service.probeHint}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-2 pt-0.5">
          <span className="inline-flex items-center gap-1">
            <Gauge size={13} className="text-ink-3 shrink-0" />
            <span>{service.latencyMs != null ? `${service.latencyMs} ms` : '—'}</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock size={13} className="text-ink-3 shrink-0" />
            <span>Ultimo controllo: {service.checkedAt || 'Mai'}</span>
          </span>
        </div>
      </div>

      <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
        <ServiceHealthBadge status={service.status} />

        <button
          type="button"
          onClick={() => onRetry(service.id)}
          disabled={isChecking}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-bg-soft hover:bg-accent-soft text-ink hover:text-secondary border border-line transition-colors disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw size={13} className={`shrink-0 ${isChecking ? 'animate-spin' : ''}`} />
          <span>Riprova</span>
        </button>
      </div>
    </div>
  )
}