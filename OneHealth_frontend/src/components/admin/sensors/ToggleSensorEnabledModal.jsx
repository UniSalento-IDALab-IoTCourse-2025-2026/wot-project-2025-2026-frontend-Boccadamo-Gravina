import { useState } from 'react'
import { Power, PowerOff } from 'lucide-react'

const REASON_MAX_LENGTH = 200

/**
 * Conferma di disattivazione (con motivo facoltativo) o di riattivazione di una smartbox.
 * Il device_id resta lo stesso: riabilitandolo si riprende lo stesso dispositivo, con il suo storico.
 */
export default function ToggleSensorEnabledModal({ device, busy = false, onClose, onConfirm }) {
  const disabling = device.enabled !== false
  const [reason, setReason] = useState('')

  return (
    <div className="fixed inset-0 z-50 bg-ink/40 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-surface border border-line rounded-[var(--radius-xl2)] p-5 sm:p-6 shadow-[var(--shadow-card-lg)] space-y-4">
        <div className="flex items-start gap-3">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              disabling ? 'bg-bg-soft text-ink-2' : 'bg-accent-soft text-secondary'
            }`}
          >
            {disabling ? <PowerOff size={20} /> : <Power size={20} />}
          </div>
          <div>
            <h2 className="text-base font-bold text-ink">
              {disabling ? 'Disabilitare la smartbox?' : 'Riabilitare la smartbox?'}
            </h2>
            <p className="text-xs text-ink-2 mt-1 leading-relaxed">
              {disabling ? (
                <>
                  <strong className="text-ink">{device.device_id}</strong> sparirà da mappe, Health Risk e
                  What-If. Resta visibile qui con il filtro “Disabilitati” e si può riabilitare in qualsiasi
                  momento. I suoi dati continuano comunque ad arrivare e a essere salvati.
                </>
              ) : (
                <>
                  <strong className="text-ink">{device.device_id}</strong> tornerà su mappe, Health Risk e
                  What-If come lo stesso dispositivo di prima, con il suo storico.
                  {device.disabled_reason && (
                    <>
                      {' '}Era stata disabilitata per: <em>{device.disabled_reason}</em>.
                    </>
                  )}{' '}
                  Se è stata riparata o spostata, valuta anche il reset della memoria EWMA.
                </>
              )}
            </p>
          </div>
        </div>

        {disabling && (
          <label className="block space-y-1">
            <span className="flex items-center justify-between text-xs text-ink-2">
              <span className="font-semibold">Motivo (facoltativo)</span>
              <span className="text-[11px] text-ink-3">
                {reason.length}/{REASON_MAX_LENGTH}
              </span>
            </span>
            <textarea
              rows={2}
              maxLength={REASON_MAX_LENGTH}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Es. sensore PM2.5 guasto, in attesa di sostituzione"
              className="w-full resize-y rounded-xl bg-bg-soft border border-line px-3 py-2 text-xs text-ink placeholder:text-ink-3 focus:outline-none focus:border-primary"
            />
          </label>
        )}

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
            disabled={busy}
            onClick={() => onConfirm(disabling ? reason.trim() || null : null)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold text-surface hover:opacity-90 disabled:opacity-50 cursor-pointer ${
              disabling ? 'bg-ink-2' : 'bg-primary'
            }`}
          >
            {disabling ? 'Disabilita' : 'Riabilita'}
          </button>
        </div>
      </div>
    </div>
  )
}
