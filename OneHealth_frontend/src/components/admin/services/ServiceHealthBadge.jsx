import { CheckCircle2, XCircle } from 'lucide-react'

export default function ServiceHealthBadge({ status }) {
  if (status === 'UP') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-success-soft text-success">
        <CheckCircle2 size={13} className="shrink-0" />
        UP
      </span>
    )
  }

  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-severe-soft text-severe">
      <XCircle size={13} className="shrink-0" />
      DOWN
    </span>
  )
}