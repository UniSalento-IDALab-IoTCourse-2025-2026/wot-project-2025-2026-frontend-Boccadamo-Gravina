import { POLLUTANT_META } from '../mocks/lecceStations'

export function getPollutantRatio(pollutant, value) {
  const meta = POLLUTANT_META[pollutant]
  if (!meta || value == null || Number.isNaN(Number(value))) return 0
  return Number(value) / meta.whoLimit
}

export function getDominantPollutant(sensors) {
  if (!sensors) return { key: 'pm25', ratio: 0 }
  const keys = ['pm25', 'no2', 'o3', 'pah']
  let best = { key: 'pm25', ratio: 0 }
  for (const key of keys) {
    const ratio = getPollutantRatio(key, sensors[key])
    if (ratio > best.ratio) {
      best = { key, ratio }
    }
  }
  return best
}

export function classifyRatio(ratio) {
  if (ratio < 0.65) {
    return {
      level: 'GOOD',
      label: 'Buona',
      badgeClass: 'bg-success-soft text-success border-success/25',
      hex: '#2a9d8f',
      rgba: 'rgba(42, 157, 143, 0.42)',
    }
  }
  if (ratio <= 1.0) {
    return {
      level: 'MODERATE',
      label: 'Moderata',
      badgeClass: 'bg-warning-soft/25 text-ink border-warning/40',
      hex: '#d99b26',
      rgba: 'rgba(217, 155, 38, 0.46)',
    }
  }
  if (ratio <= 1.5) {
    return {
      level: 'HIGH',
      label: 'Elevata',
      badgeClass: 'bg-danger-soft/25 text-danger border-danger/35',
      hex: '#eb6c67',
      rgba: 'rgba(235, 108, 103, 0.52)',
    }
  }
  return {
    level: 'CRITICAL',
    label: 'Critica',
    badgeClass: 'bg-severe-soft text-severe border-severe/30',
    hex: '#c94a4a',
      rgba: 'rgba(201, 74, 74, 0.58)',
  }
}

export function classifyRiskScore(score) {
  const val = Number(score ?? 0)
  if (val < 35) {
    return {
      level: 'LOW',
      label: 'Rischio Basso',
      badgeClass: 'bg-success-soft text-success border-success/25',
      hex: '#2a9d8f',
      rgba: 'rgba(42, 157, 143, 0.44)',
    }
  }
  if (val < 60) {
    return {
      level: 'MODERATE',
      label: 'Rischio Moderato',
      badgeClass: 'bg-warning-soft/25 text-ink border-warning/40',
      hex: '#d99b26',
      rgba: 'rgba(217, 155, 38, 0.48)',
    }
  }
  if (val < 80) {
    return {
      level: 'HIGH',
      label: 'Rischio Elevato',
      badgeClass: 'bg-danger-soft/25 text-danger border-danger/35',
      hex: '#eb6c67',
      rgba: 'rgba(235, 108, 103, 0.54)',
    }
  }
  return {
    level: 'CRITICAL',
    label: 'Rischio Critico',
    badgeClass: 'bg-severe-soft text-severe border-severe/30',
    hex: '#c94a4a',
    rgba: 'rgba(201, 74, 74, 0.60)',
  }
}

export function buildCitizenGuidance(level, dominantKey) {
  const pollutantName = POLLUTANT_META[dominantKey]?.label ?? dominantKey.toUpperCase()

  if (level === 'GOOD') {
    return {
      headline: 'Condizioni favorevoli alle attività all’aperto',
      summary: `I livelli rilevati su Lecce rientrano nei margini consigliati.`,
      tips: [
        'Attività fisica all’aperto e spostamenti a piedi o in bici consigliati.',
        'Buon momento per arieggiare regolarmente gli ambienti domestici.',
      ],
    }
  }
  if (level === 'MODERATE') {
    return {
      headline: 'Qualità accettabile: cautela per soggetti sensibili',
      summary: `Valori intermedi registrati in alcune zone (parametro principale: ${pollutantName}).`,
      tips: [
        'Chi soffre di asma o allergie moderi gli sforzi intensi vicino agli assi più trafficati.',
        'Preferire aree verdi e parchi cittadini per l’attività sportiva.',
      ],
    }
  }
  return {
    headline: 'Soglie superate: ridurre l’esposizione prolungata',
    summary: `Concentrazioni elevate di ${pollutantName} nelle aree più esposte al traffico.`,
    tips: [
      'Limitare attività fisica intensa all’aperto per bambini, anziani e soggetti fragili.',
      'Evitare la permanenza prolungata lungo le arterie ad alto scorrimento nelle ore di punta.',
    ],
  }
}

export function buildAdminAdvisory(level, dominantKey) {
  const pollutantName = POLLUTANT_META[dominantKey]?.label ?? dominantKey.toUpperCase()

  if (level === 'GOOD') {
    return {
      headline: 'Regime ordinario - Nessuna misura emergenziale richiesta',
      summary: `Tutti i quadranti urbani rientrano nei parametri ordinari.`,
      tips: [
        'Mantenere il monitoraggio continuo e la raccolta dei questionari sanitari giornalieri.',
        'Finestra favorevole per manutenzione programmata sui nodi IoT periferici.',
      ],
    }
  }
  if (level === 'MODERATE') {
    return {
      headline: 'Attenzione preventiva su zone ad alto traffico',
      summary: `Incremento di ${pollutantName}: verificare la correlazione con i sintomi segnalati.`,
      tips: [
        'Monitorare l’andamento orario sulle centraline di ingresso città.',
        'Valutare simulazioni What-If di fluidificazione traffico nelle fasce pendolari.',
      ],
    }
  }
  return {
    headline: 'Allerta operativa - Valutare misure di mitigazione urbana',
    summary: `Superamento delle soglie di attenzione per ${pollutantName} con potenziale impatto sanitario.`,
    tips: [
      'Prevedere interventi mirati con l\'ausilio della modalità What-If (limitazione traffico / ZTL temporanea) nelle zone critiche.',
      'Predisporre informative preventive per scuole e fasce fragili.',
    ],
  }
}