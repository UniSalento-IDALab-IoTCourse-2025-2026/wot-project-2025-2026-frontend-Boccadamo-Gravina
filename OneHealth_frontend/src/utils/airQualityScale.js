import { POLLUTANT_META } from '../constants/pollutants'

export function getStationDisplayName(station) {
  if (!station) return 'Postazione'
  const candidate = station.label || station.name
  if (typeof candidate === 'string' && candidate.trim().length > 0) {
    return candidate.trim()
  }
  return station.device_id || 'Postazione'
}

export function getPollutantRatio(pollutant, value) {
  const meta = POLLUTANT_META[pollutant]
  if (!meta || value == null || Number.isNaN(Number(value))) return -1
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
  if (ratio < 0) {
    return {
      level: 'NONE',
      label: '--',
      badgeClass: 'bg-surface text-ink border-ink/25',
      hex: '#2a9d8f',
      rgba: 'rgba(44, 44, 44, 0.42)',
    }
  }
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

function getPollutantLabel(key) {
  return POLLUTANT_META[key]?.label ?? key.toUpperCase()
}

function formatUniqueNames(stationsList, limit = 2) {
  const names = []
  for (const st of stationsList) {
    const label = st.displayName || getStationDisplayName(st)
    if (label && !names.includes(label)) {
      names.push(label)
    }
    if (names.length >= limit) break
  }
  return names.join(' e ')
}

function formatElevatedBreakdown(elevatedStations, fallbackKey, limit = 3) {
  if (!Array.isArray(elevatedStations) || elevatedStations.length === 0) {
    return getPollutantLabel(fallbackKey)
  }

  const byPollutant = new Map()
  for (const st of elevatedStations) {
    const key = st.dominantKey || fallbackKey
    const name = st.displayName || getStationDisplayName(st)
    if (!byPollutant.has(key)) {
      byPollutant.set(key, [])
    }
    const names = byPollutant.get(key)
    if (name && !names.includes(name)) {
      names.push(name)
    }
  }

  if (byPollutant.size === 1) {
    const [onlyKey, names] = [...byPollutant.entries()][0]
    const label = getPollutantLabel(onlyKey)
    const shown = names.slice(0, limit).join(' e ')
    return shown ? `${label} su ${shown}` : label
  }

  const parts = []
  for (const [key, names] of byPollutant.entries()) {
    const label = getPollutantLabel(key)
    const shown = names.slice(0, 2).join(' e ')
    parts.push(shown ? `${label} su ${shown}` : label)
    if (parts.length >= limit) break
  }
  return parts.join(', ')
}

export function buildCitizenGuidance(level, dominantKey, context = {}) {
  const pollutantName = getPollutantLabel(dominantKey)
  const {
    totalCount = 0,
    elevatedStations = [],
    goodStations = [],
    isLocalized = false,
  } = context

  const hotspotNames = formatUniqueNames(elevatedStations, 2)
  const cleanAreaName = formatUniqueNames(goodStations, 1)
  const elevatedBreakdown = formatElevatedBreakdown(elevatedStations, dominantKey)

  if (level === 'GOOD') {
    return {
      headline: 'Condizioni favorevoli alle attività all’aperto',
      summary:
        totalCount > 0
          ? `Tutte le ${totalCount} postazioni attive rilevano livelli entro i margini consigliati.`
          : 'I livelli rilevati su Lecce rientrano nei margini consigliati.',
      tips: [
        'Attività fisica all’aperto e spostamenti a piedi o in bici consigliati.',
        'Buon momento per arieggiare regolarmente gli ambienti domestici.',
      ],
    }
  }

  if (level === 'MODERATE') {
    return {
      headline: 'Qualità accettabile: cautela per soggetti sensibili',
      summary:
        isLocalized && hotspotNames
          ? `Valori intermedi in alcune aree, con picco maggiore su ${hotspotNames} (${pollutantName}).`
          : `Valori intermedi registrati su ${pollutantName} nelle postazioni monitorate.`,
      tips: [
        'Chi soffre di asma o allergie moderi gli sforzi intensi vicino agli assi più trafficati.',
        cleanAreaName
          ? `Preferire aree più riparate o vicine a postazioni con valori più bassi (es. ${cleanAreaName}).`
          : 'Preferire aree verdi e parchi cittadini per l’attività sportiva.',
      ],
    }
  }

  if (isLocalized) {
    return {
      headline: 'Criticità localizzata: evita le aree con valori elevati',
      summary:
        elevatedStations.length > 0
          ? `Superamento delle soglie su ${elevatedBreakdown} (${elevatedStations.length}/${totalCount} postazioni sopra soglia), mentre altre zone restano più contenute.`
          : `Superamento delle soglie su ${pollutantName} in alcune postazioni su ${totalCount}, con condizioni più contenute altrove.`,
      tips: [
        hotspotNames
          ? `Evita attività fisica intensa e soste prolungate vicino a ${hotspotNames}.`
          : 'Evita attività fisica intensa e soste prolungate vicino alle postazioni in criticità.',
        cleanAreaName
          ? `Se devi allenarti o passeggiare all’aperto, orientati verso zone più favorevoli (es. ${cleanAreaName}).`
          : 'Preferisci spazi interni ben filtrati o aree lontane dal traffico nelle ore di punta.',
      ],
    }
  }

  return {
    headline: 'Soglie superate: ridurre l’esposizione prolungata',
    summary:
      elevatedStations.length > 0
        ? `Concentrazioni elevate rilevate su più postazioni (${elevatedBreakdown}; ${elevatedStations.length}/${totalCount} sopra soglia).`
        : `Concentrazioni elevate di ${pollutantName} rilevate su più postazioni (${elevatedStations.length}/${totalCount} sopra soglia).`,
    tips: [
      'Limitare attività fisica intensa all’aperto per bambini, anziani e soggetti fragili.',
      'Evitare la permanenza prolungata lungo le arterie ad alto scorrimento nelle ore di punta.',
    ],
  }
}

export function buildAdminAdvisory(level, dominantKey, context = {}) {
  const pollutantName = getPollutantLabel(dominantKey)
  const {
    totalCount = 0,
    elevatedStations = [],
    goodStations = [],
    isLocalized = false,
  } = context

  const hotspotNames = formatUniqueNames(elevatedStations, 2)
  const goodCount = goodStations.length
  const elevatedBreakdown = formatElevatedBreakdown(elevatedStations, dominantKey)

  if (level === 'GOOD') {
    return {
      headline: 'Regime ordinario - Nessuna misura emergenziale richiesta',
      summary:
        totalCount > 0
          ? `Tutte le ${totalCount} postazioni idonee rientrano nei parametri ordinari.`
          : 'Tutti i quadranti urbani rientrano nei parametri ordinari.',
      tips: [
        'Mantenere il monitoraggio continuo e la raccolta dei questionari sanitari giornalieri.',
        'Finestra favorevole per manutenzione programmata sulle postazioni periferiche.',
      ],
    }
  }

  if (level === 'MODERATE') {
    return {
      headline: 'Attenzione preventiva su zone ad alto traffico',
      summary:
        isLocalized && hotspotNames
          ? `Valori moderati su ${pollutantName}, più marcati su ${hotspotNames}; altre ${goodCount} postazioni risultano buone.`
          : `Incremento di ${pollutantName}: verificare la correlazione con i sintomi segnalati.`,
      tips: [
        hotspotNames
          ? `Monitorare l’andamento orario in particolare su ${hotspotNames}.`
          : 'Monitorare l’andamento orario sulle postazioni di ingresso città.',
        'Valutare simulazioni What-If di fluidificazione traffico nelle fasce pendolari.',
      ],
    }
  }

  if (isLocalized) {
    return {
      headline: 'Criticità puntuale - Valuta interventi mirati e verifica postazioni',
      summary:
        elevatedStations.length > 0
          ? `Superamento soglia su ${elevatedBreakdown} (${elevatedStations.length}/${totalCount} postazioni), mentre ${goodCount} mostrano valori entro i margini.`
          : `${pollutantName} sopra soglia su alcune postazioni su ${totalCount}, con altre zone più contenute.`,
      tips: [
        hotspotNames
          ? `Simula in What-If interventi localizzati su ${hotspotNames} (ZTL, riduzione traffico o barriere verdi).`
          : 'Simula in What-If interventi localizzati sulle postazioni sopra soglia.',
        'Verifica anche se il picco è legato a un evento locale o a una calibrazione/anomalia della singola postazione.',
      ],
    }
  }

  return {
    headline: 'Allerta operativa diffusa - Valutare misure di mitigazione urbana',
    summary:
      elevatedStations.length > 0
        ? `Superamento delle soglie su più postazioni (${elevatedBreakdown}; ${elevatedStations.length}/${totalCount} sopra soglia).`
        : `Superamento delle soglie per ${pollutantName} su più postazioni (${elevatedStations.length}/${totalCount} sopra soglia).`,
    tips: [
      'Prevedere interventi mirati con l’ausilio della modalità What-If (limitazione traffico / ZTL temporanea) nelle aree critiche.',
      'Predisporre informative preventive per scuole e fasce fragili.',
    ],
  }
}