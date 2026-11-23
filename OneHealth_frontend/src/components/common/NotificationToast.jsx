import { X } from 'lucide-react'
import { useNotification } from '../../context/NotificationContext'

const TYPE_CLASSES = {
  success: 'bg-success-soft border-success/40 text-secondary',
  error: 'bg-danger-soft border-danger/40 text-danger',
  warning: 'bg-warning-soft border-warning/45 text-ink',
  info: 'bg-accent-soft border-accent/40 text-ink',
}

export default function NotificationToast() {
  const { notifications, dismiss } = useNotification()

  if (notifications.length === 0) return null

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2.5 w-80">
      {notifications.map((n) => (
        <div
          key={n.id}
          className={`flex items-start justify-between border rounded-xl px-4 py-3 shadow-card font-body transition-all ${
            TYPE_CLASSES[n.type] ?? TYPE_CLASSES.info
          }`}
        >
          <span className="text-sm leading-snug">{n.message}</span>
          <button
            onClick={() => dismiss(n.id)}
            className="ml-2 shrink-0 opacity-70 hover:opacity-100 transition-opacity cursor-pointer"
            aria-label="Chiudi notifica"
          >
            <X size={16} />
          </button>
        </div>
      ))}
    </div>
  )
}