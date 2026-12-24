export default function SensorKpiGrid({ stats }) {
  const cards = [
    { label: 'Dispositivi attivi', value: stats.total, tone: 'text-ink' },
    { label: 'Stato UP', value: stats.up, tone: 'text-success' },
    { label: 'Stato DOWN', value: stats.down, tone: 'text-danger' },
    { label: 'Senza coordinate', value: stats.missingCoords, tone: 'text-warning' },
    { label: 'Disabilitati', value: stats.disabled ?? 0, tone: 'text-ink-3' },
  ]

  return (
    <section className="grid grid-cols-2 lg:grid-cols-5 gap-4">
      {cards.map((card) => (
        <div
          key={card.label}
          className="bg-surface border border-line rounded-2xl p-4 shadow-[var(--shadow-card-sm)]"
        >
          <p className="text-xs text-ink-3">{card.label}</p>
          <p className={`text-2xl font-bold mt-1 ${card.tone}`}>{card.value}</p>
        </div>
      ))}
    </section>
  )
}