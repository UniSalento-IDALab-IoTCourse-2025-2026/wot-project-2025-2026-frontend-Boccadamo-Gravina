/**
 * Catalogo degli interventi urbani simulabili nella pagina What-If.
 *
 * `reductions` = riduzione relativa (0–1) della concentrazione di ogni inquinante
 * al centro dell'intervento, con intensità 100%. Allontanandosi dal centro l'effetto
 * decade con una gaussiana di deviazione standard `radiusKm` (vedi utils/whatIf.js).
 *
 * I valori sono ordini di grandezza ricavati dalle fonti citate (misure reali di
 * interventi in altre città), arrotondati per difetto. Dove una fonte non dà un numero
 * per un inquinante il valore è marcato come stima in `estimated`.
 */
export const INTERVENTION_TYPES = [
  {
    id: 'ztl',
    label: 'ZTL / Zona a basse emissioni',
    shortLabel: 'ZTL',
    icon: 'Car',
    color: '#38bdf8',
    description:
      'Accesso limitato ai veicoli più inquinanti. Effetto forte su NO₂ (traffico), modesto sul particolato.',
    reductions: { pm25: 0.05, no2: 0.3, o3: 0, pah: 0.1 },
    estimated: ['pah'],
    defaultRadiusKm: 0.8,
    sources: [
      {
        label: 'Madrid Central: −32% NO₂ (stazione Plaza del Carmen), EU Urban Mobility Observatory 2019',
        url: 'https://urban-mobility-observatory.transport.ec.europa.eu/news-events/news/madrids-low-emission-zone-identified-one-most-effective-eu-2019-09-30_en',
      },
      {
        label: 'Central London ULEZ: −29% NO₂ a bordo strada rispetto allo scenario senza ULEZ, GLA 2019',
        url: 'https://www.london.gov.uk/sites/default/files/ulez_six_month_evaluation_report_final_oct.pdf',
      },
      {
        label: 'Holman, Harrison, Querol (2015), Atmos. Environ. 111: LEZ tedesche, PM10 e NO₂ −"pochi punti %"',
        url: 'https://research.birmingham.ac.uk/en/publications/review-of-the-efficacy-of-low-emission-zones-to-improve-urban-air/',
      },
    ],
  },
  {
    id: 'bus',
    label: 'Corridoio bus elettrici / a basse emissioni',
    shortLabel: 'Bus elettrici',
    icon: 'Bus',
    color: '#a78bfa',
    description:
      'Sostituzione della flotta su una linea o un asse. Agisce quasi solo su NO₂, lungo il corridoio.',
    reductions: { pm25: 0.03, no2: 0.25, o3: 0, pah: 0.05 },
    estimated: ['pm25', 'pah'],
    defaultRadiusKm: 0.5,
    sources: [
      {
        label: 'London Low Emission Bus Zones: −28% NO₂ medio annuo nelle 9 zone monitorate (vs 2016), GLA',
        url: 'https://www.london.gov.uk/WHAT-WE-DO/environment/environment-publications/low-emission-bus-zones-evaluation-report',
      },
    ],
  },
  {
    id: 'green',
    label: 'Siepi e barriere verdi',
    shortLabel: 'Barriere verdi',
    icon: 'Trees',
    color: '#4ade80',
    description:
      'Siepi basse tra strada e pedoni. Trattengono il particolato, ma solo a poche decine di metri.',
    reductions: { pm25: 0.1, no2: 0.05, o3: 0, pah: 0.15 },
    estimated: ['no2', 'pah'],
    defaultRadiusKm: 0.2,
    sources: [
      {
        label: 'Abhijith & Kumar (2019): siepi in strada aperta, PM2.5 fino a −17%, black carbon fino a −52/63%',
        url: 'https://zenodo.org/records/3882642/files/Field%20investigations%20for%20evaluating%20green%20infrastructure%20effects%20on%20air%20quality%20in%20open-road%20conditions.pdf',
      },
      {
        label: 'Abhijith et al. (2017), Atmos. Environ.: review su infrastrutture verdi in strada aperta e canyon',
        url: 'https://hero.epa.gov/hero/index.cfm/reference/details/reference_id/6716648',
      },
    ],
  },
  {
    id: 'woodstove',
    label: 'Sostituzione stufe a legna / biomassa',
    shortLabel: 'Stufe a legna',
    icon: 'Flame',
    color: '#fb923c',
    description:
      'Incentivi e divieti sul riscaldamento a biomassa. Effetto ampio su particolato e IPA, nullo su NO₂.',
    reductions: { pm25: 0.35, no2: 0, o3: 0, pah: 0.35 },
    estimated: ['pah'],
    defaultRadiusKm: 2,
    sources: [
      {
        label: 'Johnston et al. (2013), BMJ 346:e8446: Launceston, PM10 invernale da 44 a 27 µg/m³ (−39%)',
        url: 'https://menzies.utas.edu.au/news-and-events/media-releases/2013/reduction-in-air-pollution-from-wood-heaters-associated-with-reduced-risk-of-death',
      },
    ],
  },
  {
    id: 'custom',
    label: 'Personalizzato',
    shortLabel: 'Personalizzato',
    icon: 'SlidersHorizontal',
    color: '#f472b6',
    description: 'Riduzioni libere per ogni inquinante.',
    reductions: { pm25: 0.1, no2: 0.1, o3: 0, pah: 0.1 },
    estimated: [],
    defaultRadiusKm: 1,
    editable: true,
    sources: [],
  },
]

export const INTERVENTION_TYPES_BY_ID = Object.fromEntries(
  INTERVENTION_TYPES.map((t) => [t.id, t])
)

export const RADIUS_LIMITS_KM = { min: 0.1, max: 3, step: 0.1 }

// Sotto questo peso gaussiano una stazione è considerata non influenzata
export const INFLUENCE_THRESHOLD = 0.05
