/**
 * Catalogo degli interventi urbani simulabili nella pagina What-If.
 *
 * `changes` = variazione relativa della concentrazione di ogni inquinante al centro
 * dell'intervento, con intensità 100%: negativa = riduzione (−0.3 = −30%),
 * positiva = aumento (+0.15 = +15%). Allontanandosi dal centro l'effetto decade
 * con una gaussiana di deviazione standard `radiusKm` (vedi utils/whatIf.js).
 *
 * I valori sono ordini di grandezza ricavati dalle fonti citate (misure reali di
 * interventi in altre città), arrotondati verso un effetto più piccolo.
 * `estimated` elenca gli inquinanti per cui la fonte non riporta un numero:
 * lì il valore è una nostra stima, coerente con il tipo di intervento.
 */
export const INTERVENTION_CATEGORIES = [
  { id: 'improve', label: 'Interventi migliorativi' },
  { id: 'worsen', label: 'Lavori e disagi (peggiorativi)' },
]

export const INTERVENTION_TYPES = [
  {
    id: 'ztl',
    category: 'improve',
    label: 'ZTL / Zona a basse emissioni',
    shortLabel: 'ZTL',
    icon: 'Car',
    color: '#38bdf8',
    description:
      'Accesso limitato ai veicoli più inquinanti. Effetto forte su NO₂ (traffico), modesto sul particolato.',
    changes: { pm25: -0.05, no2: -0.3, o3: 0, pah: -0.1 },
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
    category: 'improve',
    label: 'Corridoio bus elettrici / a basse emissioni',
    shortLabel: 'Bus elettrici',
    icon: 'Bus',
    color: '#a78bfa',
    description:
      'Sostituzione della flotta su una linea o un asse. Agisce quasi solo su NO₂, lungo il corridoio.',
    changes: { pm25: -0.03, no2: -0.25, o3: 0, pah: -0.05 },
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
    category: 'improve',
    label: 'Siepi e barriere verdi',
    shortLabel: 'Barriere verdi',
    icon: 'Trees',
    color: '#4ade80',
    description:
      'Siepi basse tra strada e pedoni. Trattengono il particolato, ma solo a poche decine di metri.',
    changes: { pm25: -0.1, no2: -0.05, o3: 0, pah: -0.15 },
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
    category: 'improve',
    label: 'Sostituzione stufe a legna / biomassa',
    shortLabel: 'Stufe a legna',
    icon: 'Flame',
    color: '#fb923c',
    description:
      'Incentivi e divieti sul riscaldamento a biomassa. Effetto ampio su particolato e IPA, nullo su NO₂.',
    changes: { pm25: -0.35, no2: 0, o3: 0, pah: -0.35 },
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
    id: 'construction',
    category: 'worsen',
    label: 'Cantiere / lavori edili o stradali',
    shortLabel: 'Cantiere',
    icon: 'HardHat',
    color: '#facc15',
    description:
      'Polveri da scavi e demolizioni, scarichi dei mezzi da lavoro. Effetto molto locale, soprattutto sul particolato.',
    changes: { pm25: 0.15, no2: 0.1, o3: 0, pah: 0.1 },
    estimated: ['pm25', 'no2', 'pah'],
    defaultRadiusKm: 0.3,
    sources: [
      {
        label: 'Azarmi et al. (2016), Environ. Sci.: Processes Impacts: cantieri a Londra, PM10 ~2.2× nelle ore di lavoro, calo rapido con la distanza, effetto minore su PM2.5',
        url: 'https://pubs.rsc.org/en/content/articlehtml/2016/em/c5em00549c',
      },
      {
        label: 'Font et al. (2014), Sci. Total Environ.: allargamento stradale, emissioni PM10 ~3× il valore d’inventario',
        url: 'https://kclpure.kcl.ac.uk/ws/files/124306368/1_s2.0_S0048969714010900_main.pdf',
      },
    ],
  },
  {
    id: 'detour',
    category: 'worsen',
    label: 'Chiusura strada / deviazione del traffico',
    shortLabel: 'Deviazione traffico',
    icon: 'Construction',
    color: '#f87171',
    description:
      'Piazza il punto sulle strade che ricevono il traffico deviato: più code e rallentamenti, quindi più NO₂.',
    changes: { pm25: 0.02, no2: 0.05, o3: 0, pah: 0.03 },
    estimated: ['pm25', 'pah'],
    defaultRadiusKm: 0.6,
    sources: [
      {
        label: 'Airparif (2017): chiusura delle rive della Senna, NO₂ fino a +5% sui percorsi alternativi',
        url: 'https://airparif.fr/sites/default/files/document_publication/PR_Airparif_EN_VSB_040417.pdf',
      },
    ],
  },
  {
    id: 'custom',
    category: 'improve',
    label: 'Personalizzato',
    shortLabel: 'Personalizzato',
    icon: 'SlidersHorizontal',
    color: '#f472b6',
    description:
      'Scegli tu i parametri dell\'intervento.',
    changes: { pm25: -0.1, no2: -0.1, o3: 0, pah: -0.1 },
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

// Limiti degli slider del tipo "Personalizzato"
export const CUSTOM_CHANGE_LIMITS = { min: -0.8, max: 1, step: 0.01 }

// Sotto questo peso gaussiano una stazione è considerata non influenzata
export const INFLUENCE_THRESHOLD = 0.05

// Spiegazione della formula, condivisa tra pagina e report esportato
export const EFFECT_FORMULA_TEXT =
  'Ogni intervento cambia le concentrazioni delle stazioni vicine di: variazione al centro × intensità × peso, ' +
  'con peso = exp(−d² / 2r²), dove d è la distanza tra stazione e intervento e r il raggio d’azione ' +
  '(peso 1 al centro, circa 0,6 a distanza r, sotto 0,15 a distanza 2r).'
