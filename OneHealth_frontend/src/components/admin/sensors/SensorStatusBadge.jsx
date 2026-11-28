import { Wifi, WifiOff } from 'lucide-react'

export default function SensorStatusBadge({ status }) {
  const isUp = status === 'ONLINE' || status === 'UP'

  if (isUp) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-success-soft text-success">
        <Wifi size={13} />
        UP
      </span>
    )
  }

  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-severe-soft text-severe">
      <WifiOff size={13} />
      DOWN
    </span>
  )
}