import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, ClipboardCheck, ShieldAlert } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useNotification } from '../../context/NotificationContext'
import { ROUTES } from '../../constants/routes'
import { ENDPOINTS } from '../../constants/endpoints'
import axiosInstance from '../../services/axiosInstance'

const SCORE_LABELS = {
  1: 'Per niente',
  2: 'Poco',
  3: 'Abbastanza',
  4: 'Molto',
  5: 'Moltissimo',
}

export default function QuestionnairePage() {
  const { user } = useAuth()
  const notify = useNotification()

  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [alreadySubmitted, setAlreadySubmitted] = useState(false)
  const [questions, setQuestions] = useState([])
  const [answers, setAnswers] = useState({})

  useEffect(() => {
    async function fetchQuestionnaire() {
      try {
        const { data } = await axiosInstance.get(ENDPOINTS.data.questionnaire)
        setQuestions(data.questions)
        setAlreadySubmitted(data.already_submitted)
        const initial = {}
        data.questions.forEach((q) => { initial[q.id] = 1 })
        setAnswers(initial)
      } catch {
        notify?.showError?.('Impossibile caricare il questionario.')
      } finally {
        setLoading(false)
      }
    }
    fetchQuestionnaire()
  }, [])

  function setScore(id, score) {
    setAnswers((prev) => ({ ...prev, [id]: score }))
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (alreadySubmitted || submitting) return
    setSubmitting(true)
    try {
      await axiosInstance.post(ENDPOINTS.data.questionnaire, { answers })
      setAlreadySubmitted(true)
      notify?.showSuccess?.('Questionario giornaliero inviato e anonimizzato con successo.')
    } catch (err) {
      const detail = err?.response?.data?.detail
      if (err?.response?.status === 409) {
        setAlreadySubmitted(true)
        notify?.showError?.(detail || 'Hai già inviato il questionario oggi.')
      } else {
        notify?.showError?.(detail || 'Errore durante l\'invio. Riprova.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div>
        <Link
          to={ROUTES.home}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-2 hover:text-ink transition-colors"
        >
          <ArrowLeft size={14} />
          <span>Torna alla mappa qualità dell'aria</span>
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

      {loading ? (
        <div className="flex justify-center py-12">
          <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      ) : alreadySubmitted ? (
        <section className="bg-surface border border-success/30 rounded-[var(--radius-xl2)] p-6 shadow-[var(--shadow-card)] space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-success-soft text-success flex items-center justify-center shrink-0">
              <CheckCircle2 size={22} />
            </div>
            <div>
              <h2 className="text-base font-bold text-ink">
                Questionario di oggi già registrato
              </h2>
              <p className="text-xs text-ink-2 mt-0.5">
                Hai già contribuito per la giornata odierna. Potrai inviare un nuovo aggiornamento a partire da domani.
              </p>
            </div>
          </div>
        </section>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="bg-surface border border-line rounded-[var(--radius-xl2)] p-5 sm:p-6 shadow-[var(--shadow-card)] space-y-6"
        >
          <div className="space-y-3">
            <div>
              <h2 className="text-sm font-bold text-ink">
                Quanto hai avvertito questi sintomi nelle ultime 24 ore?
              </h2>
              <p className="text-xs text-ink-3">
                Indica l'intensità per ciascun sintomo da 1 (per niente) a 5 (moltissimo).
              </p>
            </div>

            <div className="space-y-4">
              {questions.map((q) => (
                <div key={q.id} className="space-y-2">
                  <p className="text-xs font-semibold text-ink">{q.text}</p>
                  <div className="flex gap-2">
                    {[1, 2, 3, 4, 5].map((score) => (
                      <button
                        key={score}
                        type="button"
                        onClick={() => setScore(q.id, score)}
                        title={SCORE_LABELS[score]}
                        className={`flex-1 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                          answers[q.id] === score
                            ? 'bg-primary text-surface border-primary'
                            : 'bg-bg-soft text-ink-2 border-line-2 hover:text-ink'
                        }`}
                      >
                        {score}
                      </button>
                    ))}
                  </div>
                  <div className="flex justify-between text-[10px] text-ink-3 px-0.5">
                    <span>Per niente</span>
                    <span>Moltissimo</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-line-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] text-ink-3">
              <ShieldAlert size={14} className="text-primary" />
              Invio anonimizzato: il tuo ID utente serve solo a garantire max 1 invio/giorno.
            </span>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-xl bg-primary text-surface hover:bg-secondary text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {submitting ? 'Invio in corso…' : 'Invia questionario di oggi'}
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
