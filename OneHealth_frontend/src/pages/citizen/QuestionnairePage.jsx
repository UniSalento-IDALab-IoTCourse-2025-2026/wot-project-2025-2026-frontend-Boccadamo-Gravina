import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, ClipboardCheck, ShieldAlert } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useNotification } from '../../context/NotificationContext'
import { loadMockState, saveMockState } from '../../mocks/mockDataStore'
import { ROUTES } from '../../constants/routes'

const SYMPTOMS = [
  { id: 'cough', label: 'Tosse secca o persistente', desc: 'Comparsa o peggioramento nelle ultime 24 ore' },
  { id: 'shortness_of_breath', label: 'Affanno o mancanza di respiro', desc: 'Durante camminata o sforzi lievi' },
  { id: 'throat_irritation', label: 'Irritazione a gola o vie nasali', desc: 'Bruciore, secchezza o congestione' },
  { id: 'wheezing', label: 'Respiro sibilante / senso di oppressione', desc: 'Fischio respiratorio o pesantezza al torace' },
]

const LECCE_DISTRICTS = [
  'Centro Storico / Porta Napoli',
  'Mazzini / Piazza Sant’Oronzo',
  'San Lazzaro / Partigiani',
  'Rudiae / Viale Università',
  'Santa Rosa / Salesiani',
  'Zona Industriale / Tangenziale Ovest',
  'San Cataldo / Marine',
]

function getTodayKey() {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export default function QuestionnairePage() {
  const { user } = useAuth()
  const notify = useNotification()
  const userKey = user?.id || user?.username || 'citizen-local'
  const todayKey = getTodayKey()

  const [mockState, setMockState] = useState(() => loadMockState())

  const existingSubmission = useMemo(() => {
    const entry = mockState.questionnaireSubmissions?.[userKey]
    if (entry && entry.date === todayKey) return entry
    return null
  }, [mockState, userKey, todayKey])

  const [selectedSymptoms, setSelectedSymptoms] = useState([])
  const [severity, setSeverity] = useState('NONE') // 'NONE' | 'MILD' | 'MODERATE' | 'SEVERE'
  const [district, setDistrict] = useState(LECCE_DISTRICTS[0])
  const [outdoorExposure, setOutdoorExposure] = useState('1_3H')
  const [notes, setNotes] = useState('')

  function toggleSymptom(id) {
    setSelectedSymptoms((prev) => {
      const next = prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
      if (next.length === 0) {
        setSeverity('NONE')
      } else if (severity === 'NONE') {
        setSeverity('MILD')
      }
      return next
    })
  }

  function handleSubmit(e) {
    e.preventDefault()
    if (existingSubmission) return

    const submission = {
      date: todayKey,
      submittedAt: new Date().toISOString(),
      payload: {
        symptoms: selectedSymptoms,
        severity: selectedSymptoms.length === 0 ? 'NONE' : severity,
        district,
        outdoorExposure,
        notes: notes.trim(),
      },
    }

    const updated = {
      ...mockState,
      questionnaireSubmissions: {
        ...(mockState.questionnaireSubmissions || {}),
        [userKey]: submission,
      },
    }

    saveMockState(updated)
    setMockState(updated)
    notify?.showSuccess?.('Questionario giornaliero inviato e anonimizzato con successo.')
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div>
        <Link
          to={ROUTES.home}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-2 hover:text-ink transition-colors"
        >
          <ArrowLeft size={14} />
          <span>Torna alla mappa qualità dell’aria</span>
        </Link>
      </div>

      <section className="bg-surface border border-line rounded-[var(--radius-xl2)] p-5 sm:p-6 shadow-[var(--shadow-card-sm)] space-y-2">
        <h1 className="text-xl sm:text-2xl font-bold text-ink">
          Questionario Sintomi (Ultime 24h)
        </h1>
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary bg-accent-soft px-2.5 py-1 rounded-full">
          <ClipboardCheck size={13} />
          <span>Sorveglianza Partecipativa - 1 invio al giorno</span>
        </div>
        <p className="text-sm text-ink-2 leading-relaxed">
          I dati vengono aggregati e anonimizzati a livello cittadino.
        </p>
      </section>

      {existingSubmission ? (
        <section className="bg-surface border border-success/30 rounded-[var(--radius-xl2)] p-6 shadow-[var(--shadow-card)] space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-success-soft text-success flex items-center justify-center shrink-0">
              <CheckCircle2 size={22} />
            </div>
            <div>
              <h2 className="text-base font-bold text-ink">
                Questionario di oggi già registrato ({todayKey})
              </h2>
              <p className="text-xs text-ink-2 mt-0.5">
                Hai già contribuito per la giornata odierna. Potrai inviare un nuovo aggiornamento a partire da domani.
              </p>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-bg-soft border border-line-2 space-y-2 text-xs text-ink-2">
            <p>
              <strong className="text-ink">Zona prevalente:</strong> {existingSubmission.payload.district}
            </p>
            <p>
              <strong className="text-ink">Sintomi segnalati:</strong>{' '}
              {existingSubmission.payload.symptoms.length === 0
                ? 'Nessun sintomo respiratorio'
                : existingSubmission.payload.symptoms
                    .map((id) => SYMPTOMS.find((s) => s.id === id)?.label || id)
                    .join(', ')}
            </p>
            <p>
              <strong className="text-ink">Intensità percepita:</strong>{' '}
              {existingSubmission.payload.severity === 'NONE'
                ? 'Assente'
                : existingSubmission.payload.severity === 'MILD'
                ? 'Lieve'
                : existingSubmission.payload.severity === 'MODERATE'
                ? 'Moderata'
                : 'Intensa'}
            </p>
          </div>
        </section>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="bg-surface border border-line rounded-[var(--radius-xl2)] p-5 sm:p-6 shadow-[var(--shadow-card)] space-y-6"
        >
          {/* Sintomi */}
          <div className="space-y-3">
            <div>
              <h2 className="text-sm font-bold text-ink">
                1. Hai avvertito qualcuno di questi sintomi nelle ultime 24 ore?
              </h2>
              <p className="text-xs text-ink-3">
                Se non hai avuto alcun sintomo, lascia tutte le caselle deselezionate e invia comunque il questionario.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {SYMPTOMS.map((item) => {
                const checked = selectedSymptoms.includes(item.id)
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => toggleSymptom(item.id)}
                    className={`text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                      checked
                        ? 'bg-accent-soft border-primary text-ink'
                        : 'bg-bg-soft border-line-2 text-ink-2 hover:border-line'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-ink">{item.label}</span>
                      <span
                        className={`w-4 h-4 rounded flex items-center justify-center text-[10px] font-bold border ${
                          checked
                            ? 'bg-primary text-surface border-primary'
                            : 'bg-surface border-line'
                        }`}
                      >
                        {checked ? '✓' : ''}
                      </span>
                    </div>
                    <p className="text-[11px] text-ink-2 mt-1">{item.desc}</p>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Intensità (solo se presenti sintomi) */}
          {selectedSymptoms.length > 0 && (
            <div className="space-y-2">
              <label className="block text-sm font-bold text-ink">
                2. Intensità complessiva dei sintomi
              </label>
              <div className="grid grid-cols-3 gap-2.5">
                {[
                  { value: 'MILD', label: 'Lieve' },
                  { value: 'MODERATE', label: 'Moderata' },
                  { value: 'SEVERE', label: 'Intensa' },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setSeverity(opt.value)}
                    className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                      severity === opt.value
                        ? 'bg-primary text-surface border-primary'
                        : 'bg-bg-soft text-ink-2 border-line-2 hover:text-ink'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Zona & Esposizione */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="district" className="block text-xs font-bold text-ink">
                Quartiere prevalente (ultime 24h)
              </label>
              <select
                id="district"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className="w-full rounded-xl bg-bg-soft border border-line px-3 py-2 text-xs text-ink focus:outline-none focus:border-primary"
              >
                {LECCE_DISTRICTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="exposure" className="block text-xs font-bold text-ink">
                Tempo trascorso all’aperto
              </label>
              <select
                id="exposure"
                value={outdoorExposure}
                onChange={(e) => setOutdoorExposure(e.target.value)}
                className="w-full rounded-xl bg-bg-soft border border-line px-3 py-2 text-xs text-ink focus:outline-none focus:border-primary"
              >
                <option value="LT_1H">Meno di 1 ora</option>
                <option value="1_3H">Tra 1 e 3 ore</option>
                <option value="GT_3H">Più di 3 ore</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="notes" className="block text-xs font-bold text-ink">
              Note aggiuntive opzionali (es. allergie note, attività sportiva)
            </label>
            <textarea
              id="notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Facoltativo..."
              className="w-full rounded-xl bg-bg-soft border border-line px-3 py-2 text-xs text-ink focus:outline-none focus:border-primary"
            />
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-line-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] text-ink-3">
              <ShieldAlert size={14} className="text-primary" />
              Invio anonimizzato: il tuo ID utente serve solo a garantire max 1 invio/giorno.
            </span>

            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-primary text-surface hover:bg-secondary text-xs font-semibold transition-colors cursor-pointer"
            >
              Invia questionario di oggi
            </button>
          </div>
        </form>
      )}
    </div>
  )
}