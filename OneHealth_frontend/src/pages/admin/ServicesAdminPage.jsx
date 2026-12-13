import { useEffect } from 'react'
import { Activity, RefreshCw } from 'lucide-react'
import { useServicesHealth } from '../../hooks/useServicesHealth'
import ServiceHealthRow from '../../components/admin/services/ServiceHealthRow'

export default function ServicesAdminPage() {
  const { services, checkingIds, checkingAll, checkOne, checkAll } = useServicesHealth()

  useEffect(() => {
    checkAll()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const upCount = services.filter((s) => s.status === 'UP').length

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <section className="bg-surface border border-line rounded-[var(--radius-xl2)] p-5 sm:p-6 shadow-[var(--shadow-card-sm)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-xl sm:text-2xl font-bold text-ink tracking-tight">
            Health dei Servizi
          </h1>
          <p className="text-sm text-ink-2">
            Controllo diretto dal frontend ({upCount}/{services.length} servizi UP).
          </p>
        </div>

        <button
          type="button"
          onClick={checkAll}
          disabled={checkingAll}
          className="self-start sm:self-center inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary hover:bg-secondary text-surface text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw size={14} className={`shrink-0 ${checkingAll ? 'animate-spin' : ''}`} />
          <span>Controlla tutti</span>
        </button>
      </section>

      <section className="bg-surface border border-line rounded-[var(--radius-xl2)] shadow-[var(--shadow-card-sm)] divide-y divide-line-2 overflow-hidden">
        {services.map((srv) => (
          <ServiceHealthRow
            key={srv.id}
            service={srv}
            isChecking={checkingIds.includes(srv.id)}
            onRetry={checkOne}
          />
        ))}
      </section>
    </div>
  )
}