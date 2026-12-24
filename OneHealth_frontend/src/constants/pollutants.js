// Inquinanti misurati dalle smartbox e mostrati in mappe, storico e What-If
export const POLLUTANTS = ['pm25', 'no2', 'o3', 'pah']

// Inquinanti usati per stimare DALY e Health Risk Score. Il PAH è escluso: il modello "hap"
// è addestrato sull'inquinamento domestico da combustibili solidi (quota di popolazione),
// non sugli idrocarburi policiclici aromatici in ng/m³ misurati dai sensori.
export const RISK_POLLUTANTS = ['pm25', 'no2', 'o3']

// Unità come arrivano da edge e backend (nessuna conversione nel frontend):
// PM2.5 e NO₂ in µg/m³, O₃ in ppb (come i dati di addestramento del modello "ozone"), PAH in ng/m³.
export const POLLUTANT_META = {
  pm25: { label: 'PM2.5', unit: 'µg/m³', whoLimit: 15, maxScale: 50, usedForRisk: true },
  no2: { label: 'NO₂', unit: 'µg/m³', whoLimit: 25, maxScale: 90, usedForRisk: true },
  // Linea guida OMS 2021 sulla media 8 ore: 100 µg/m³ ≈ 51 ppb (1 ppb O₃ = 1,96 µg/m³ a 25 °C)
  o3: { label: 'O₃', unit: 'ppb', whoLimit: 51, maxScale: 80, usedForRisk: true },
  // Valore obiettivo UE per il benzo[a]pirene (media annua): 1 ng/m³
  pah: { label: 'PAH', unit: 'ng/m³', whoLimit: 1.0, maxScale: 4.5, usedForRisk: false },
}

export const NOT_USED_FOR_RISK_NOTE =
  'Misurato e monitorato, ma non usato nel calcolo del rischio: il modello disponibile non è addestrato su questo inquinante.'
