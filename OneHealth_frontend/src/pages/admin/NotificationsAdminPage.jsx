import { useEffect, useMemo, useState } from 'react'
import { Bell, CheckCheck, RefreshCw } from 'lucide-react'
import { useNotifications } from '../../hooks/useNotifications'

const SEVERITY_STYLES = {
  high: 'bg-danger border-danger text-white',
  medium: 'bg-warning-soft border-warning/40 text-ink',
}

const TYPE_LABELS = {
  air_quality_anomaly: 'Anomalia aria',
  health_anomaly: 'Anomalia sanitaria',
}

const PERIOD_OPTIONS = [
  { label: 'Ultime 24h', value: '24h' },
  { label: 'Ultima settimana', value: '7d' },
  { label: 'Tutte', value: 'all' },
]

function isWithinPeriod(createdAt, period) {
  if (period === 'all') return true
  const now = Date.now()
  const ms = period === '24h' ? 24 * 60 * 60 * 1000 : 7 * 24 * 60 * 60 * 1000
  return new Date(createdAt).getTime() >= now - ms
}

function FilterGroup({ label, options, value, onChange }) {
  return (
    <div className="flex items-center gap-2 flex-wrap">
      <span className="text-xs text-ink-3 font-medium shrink-0">{label}</span>
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          onClick={() => onChange(opt.value === value ? null : opt.value)}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
            value === opt.value
              ? 'bg-primary text-surface'
              : 'bg-bg-soft text-ink-2 hover:text-ink'
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  )
}

const PAGE_SIZE = 10

export default function NotificationsAdminPage() {
  const [unreadOnly, setUnreadOnly] = useState(false)
  const [filterType, setFilterType] = useState(null)
  const [filterSeverity, setFilterSeverity] = useState(null)
  const [filterPeriod, setFilterPeriod] = useState('all')
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE)

  const { notifications, unreadCount, loading, error, fetchNotifications, markAsRead, markAllAsRead } =
    useNotifications({ enabled: true })

  const filtered = useMemo(() => {
    return notifications.filter((n) => {
      if (unreadOnly && n.read) return false
      if (filterType && n.type !== filterType) return false
      if (filterSeverity && n.severity !== filterSeverity) return false
      if (!isWithinPeriod(n.created_at, filterPeriod)) return false
      return true
    })
  }, [notifications, unreadOnly, filterType, filterSeverity, filterPeriod])

  useEffect(() => { setVisibleCount(PAGE_SIZE) }, [unreadOnly, filterType, filterSeverity, filterPeriod])

  const visible = filtered.slice(0, visibleCount)
  const hasMore = filtered.length > visibleCount

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <section className="bg-surface border border-line rounded-[var(--radius-xl2)] p-5 sm:p-6 shadow-[var(--shadow-card-sm)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-xl sm:text-2xl font-bold text-ink tracking-tight flex items-center gap-2">
            <Bell size={22} className="text-primary" />
            Notifiche
          </h1>
          <p className="text-sm text-ink-2">
            Anomalie rilevate dai sensori e dai dati sanitari aggregati.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={fetchNotifications}
            className="inline-flex items-center gap-1.5 text-xs text-primary hover:underline font-medium cursor-pointer"
          >
            <RefreshCw size={13} />
            Aggiorna
          </button>

          {unreadCount > 0 && (
            <button
              type="button"
              onClick={markAllAsRead}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-surface text-xs font-semibold hover:bg-secondary transition-colors cursor-pointer"
            >
              <CheckCheck size={14} />
              Segna tutte come lette ({unreadCount})
            </button>
          )}
        </div>
      </section>

      {/* Filtri */}
      <div className="bg-surface border border-line rounded-2xl p-4 space-y-3">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs text-ink-3 font-medium shrink-0">Lette</span>
          <button
            type="button"
            onClick={() => setUnreadOnly(false)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              !unreadOnly ? 'bg-primary text-surface' : 'bg-bg-soft text-ink-2 hover:text-ink'
            }`}
          >
            Tutte
          </button>
          <button
            type="button"
            onClick={() => setUnreadOnly(true)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              unreadOnly ? 'bg-primary text-surface' : 'bg-bg-soft text-ink-2 hover:text-ink'
            }`}
          >
            Non lette {unreadCount > 0 && `(${unreadCount})`}
          </button>
        </div>

        <FilterGroup
          label="Tipo"
          options={[
            { label: 'Anomalia aria', value: 'air_quality_anomaly' },
            { label: 'Anomalia sanitaria', value: 'health_anomaly' },
          ]}
          value={filterType}
          onChange={setFilterType}
        />

        <FilterGroup
          label="Severità"
          options={[
            { label: 'Alta', value: 'high' },
            { label: 'Media', value: 'medium' },
          ]}
          value={filterSeverity}
          onChange={setFilterSeverity}
        />

        <FilterGroup
          label="Periodo"
          options={PERIOD_OPTIONS}
          value={filterPeriod}
          onChange={(v) => setFilterPeriod(v ?? 'all')}
        />
      </div>

      {/* Lista */}
      {loading && <p className="text-sm text-ink-3">Caricamento...</p>}
      {error && <p className="text-sm text-danger font-medium">{error}</p>}

      {!loading && !error && visible.length === 0 && (
        <div className="bg-surface border border-line rounded-2xl p-10 text-center text-sm text-ink-3">
          Nessuna notifica corrispondente ai filtri selezionati.
        </div>
      )}

      <div className="space-y-3">
        {visible.map((n) => (

          <div
            key={n.id}
            className={`bg-surface border rounded-2xl p-4 shadow-[var(--shadow-card-sm)] flex items-start gap-4 transition-opacity ${
              n.read ? 'opacity-70' : 'opacity-100'
            }`}
          >
            <div className="flex-1 min-w-0 space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${
                    SEVERITY_STYLES[n.severity] ?? 'bg-bg-soft border-line text-ink-2'
                  }`}
                >
                  {n.severity === 'high' ? 'Alta' : 'Media'}
                </span>
                <span className="text-[11px] text-ink-3 bg-bg-soft px-2 py-0.5 rounded-full border border-line">
                  {TYPE_LABELS[n.type] ?? n.type}
                </span>
                {!n.read && (
                  <span className="w-2 h-2 rounded-full bg-primary shrink-0" title="Non letta" />
                )}
              </div>
              <p className="text-sm font-semibold text-ink">{n.title}</p>
              <p className="text-xs text-ink-2 leading-relaxed whitespace-pre-wrap">{n.body}</p>
              <p className="text-[11px] text-ink-3">
                {new Date(n.created_at).toLocaleString('it-IT')}
              </p>
            </div>

            {!n.read && (
              <button
                type="button"
                onClick={() => markAsRead(n.id)}
                className="shrink-0 mt-1 p-1.5 rounded-lg text-primary hover:bg-accent-soft transition-colors cursor-pointer"
                aria-label="Segna come letta"
                title="Segna come letta"
              >
                <CheckCheck size={16} />
              </button>
            )}
          </div>
        ))}

        {hasMore && (
          <button
            type="button"
            onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
            className="w-full py-2.5 rounded-2xl border border-line text-xs font-semibold text-ink-2 hover:text-ink hover:bg-bg-soft transition-colors cursor-pointer"
          >
            Mostra altri {Math.min(PAGE_SIZE, filtered.length - visibleCount)} di {filtered.length - visibleCount} rimasti
          </button>
        )}
      </div>
    </div>
  )
}
