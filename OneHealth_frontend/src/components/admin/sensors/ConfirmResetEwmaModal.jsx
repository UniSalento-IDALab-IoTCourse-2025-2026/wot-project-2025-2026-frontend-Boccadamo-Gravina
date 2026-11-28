import { RotateCcw } from 'lucide-react'

export default function ConfirmResetEwmaModal({ device, onClose, onConfirm }) {
  return (
    <div className="fixed inset-0 z-50 bg-ink/40 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-surface border border-line rounded-[var(--radius-xl2)] p-5 sm:p-6 shadow-[var(--shadow-card-lg)] space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-danger/10 text-danger flex items-center justify-center shrink-0">
            <RotateCcw size={20} />
          </div>
          <div>
            <h2 className="text-base font-bold text-ink">Azzerare memoria EWMA?</h2>
            <p className="text-xs text-ink-2 mt-1 leading-relaxed">
              Verrà eliminata la memoria storica EWMA per{' '}
              <strong className="text-ink">{device.device_id}</strong>. Il sensore rientrerà in
              fase di warm-up prima di emettere nuove anomalie confermate.
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-line-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-bg-soft text-ink-2 hover:text-ink border border-line cursor-pointer"
          >
            Annulla
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-danger text-surface hover:opacity-90 cursor-pointer"
          >
            Conferma reset memoria
          </button>
        </div>
      </div>
    </div>
  )
}