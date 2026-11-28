import { Building2, ShieldCheck, Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'
import {
  buildAdminAdvisory,
  buildCitizenGuidance,
  classifyRatio,
  getDominantPollutant,
} from '../../utils/airQualityScale'
import { ROUTES } from '../../constants/routes'

export default function GuidanceCard({ stations, role }) {
  if (role !== 'CITIZEN' && role !== 'ADMIN') return null

  const activeStations = (stations || []).filter((s) => s.status === 'ONLINE' && s.sensors)

  let maxRatio = 0
  let dominantKey = 'pm25'

  for (const st of activeStations) {
    const dom = getDominantPollutant(st.sensors)
    if (dom.ratio > maxRatio) {
      maxRatio = dom.ratio
      dominantKey = dom.key
    }
  }

  const levelInfo = classifyRatio(maxRatio)
  const isAdmin = role === 'ADMIN'
  const content = isAdmin
    ? buildAdminAdvisory(levelInfo.level, dominantKey)
    : buildCitizenGuidance(levelInfo.level, dominantKey)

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
        <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${levelInfo.badgeClass}`}>
          {levelInfo.label}
        </span>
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