import { Building2, ShieldCheck, Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'
import {
  buildAdminAdvisory,
  buildCitizenGuidance,
  classifyRatio,
  getDominantPollutant,
  getStationDisplayName,
} from '../../utils/airQualityScale'
import { getReferenceTimestamp, isStationEligible } from '../../hooks/useHealthRisk'
import { ROUTES } from '../../constants/routes'

export default function GuidanceCard({ stations, role }) {
  if (role !== 'CITIZEN' && role !== 'ADMIN') return null

  const list = Array.isArray(stations) ? stations : []
  const referenceTs = getReferenceTimestamp(list)
  const eligibleStations = list.filter((s) => isStationEligible(s, referenceTs))

  if (eligibleStations.length === 0) {
    return (
      <div className="bg-surface border border-line rounded-[var(--radius-xl2)] p-5 shadow-[var(--shadow-card-sm)] space-y-2">
        <div className="flex items-center gap-2">
          {role === 'ADMIN' ? (
            <Building2 size={18} className="text-primary" />
          ) : (
            <ShieldCheck size={18} className="text-primary" />
          )}
          <h3 className="text-base font-bold text-ink">
            {role === 'ADMIN' ? 'Indicazioni Operative Ente' : 'Consigli per la Salute'}
          </h3>
        </div>
        <p className="text-xs text-ink-2 leading-relaxed">
          Nessuna postazione idonea e aggiornata disponibile al momento per elaborare indicazioni affidabili.
        </p>
      </div>
    )
  }

  let maxRatio = 0
  let dominantKey = 'pm25'
  const elevatedStations = []
  const goodStations = []

  for (const st of eligibleStations) {
    const dom = getDominantPollutant(st.sensors)
    if (dom.ratio > maxRatio) {
      maxRatio = dom.ratio
      dominantKey = dom.key
    }

    const displayName = getStationDisplayName(st)
    if (dom.ratio > 1.0) {
      elevatedStations.push({
        displayName,
        ratio: dom.ratio,
        dominantKey: dom.key,
      })
    } else if (dom.ratio < 0.65) {
      goodStations.push({
        displayName,
        ratio: dom.ratio,
        dominantKey: dom.key,
      })
    }
  }

  elevatedStations.sort((a, b) => b.ratio - a.ratio)
  goodStations.sort((a, b) => a.ratio - b.ratio)

  const totalCount = eligibleStations.length
  const isLocalized =
    elevatedStations.length > 0 && elevatedStations.length < totalCount

  const levelInfo = classifyRatio(maxRatio)
  const isAdmin = role === 'ADMIN'
  const context = {
    totalCount,
    elevatedStations,
    goodStations,
    isLocalized,
  }

  const content = isAdmin
    ? buildAdminAdvisory(levelInfo.level, dominantKey, context)
    : buildCitizenGuidance(levelInfo.level, dominantKey, context)

  return (
    <div className="bg-surface border border-line rounded-[var(--radius-xl2)] p-5 shadow-[var(--shadow-card-sm)] space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {isAdmin ? (
            <Building2 size={18} className="text-primary" />
          ) : (
            <ShieldCheck size={18} className="text-primary" />
          )}
          <h3 className="text-base font-bold text-ink">
            {isAdmin ? 'Indicazioni Operative Ente' : 'Consigli per la Salute'}
          </h3>
        </div>
        <div className="flex items-center gap-1.5">
          {isLocalized && (
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-bg-soft text-ink-2 border border-line-2">
              Localizzata
            </span>
          )}
          <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${levelInfo.badgeClass}`}>
            {levelInfo.label}
          </span>
        </div>
      </div>

      <p className="text-sm font-semibold text-ink">{content.headline}</p>
      <p className="text-xs text-ink-2 leading-relaxed">{content.summary}</p>

      <ul className="space-y-2 text-xs text-ink-2">
        {content.tips.map((tip, idx) => (
          <li key={idx} className="flex items-start gap-2">
            <Sparkles size={14} className="text-accent shrink-0 mt-0.5" />
            <span>{tip}</span>
          </li>
        ))}
      </ul>

      {role === 'CITIZEN' && (
        <div className="pt-3 border-t border-line-2">
          <Link
            to={ROUTES.questionnaire}
            className="inline-flex items-center justify-center w-full py-2 px-3 rounded-xl bg-accent-soft text-secondary hover:bg-accent/20 text-xs font-semibold transition-colors"
          >
            Compila il questionario respiratorio di oggi
          </Link>
        </div>
      )}

      {isAdmin && (
        <div className="pt-3 border-t border-line-2">
          <Link
            to={ROUTES.whatIf}
            className="inline-flex items-center justify-center w-full py-2 px-3 rounded-xl bg-secondary text-surface hover:bg-primary text-xs font-semibold transition-colors"
          >
            Simula intervento urbano in What-If →
          </Link>
        </div>
      )}
    </div>
  )
}