export const POLLUTANTS = ['pm25', 'no2', 'o3', 'pah']

export const POLLUTANT_META = {
  pm25: { label: 'PM2.5', unit: 'µg/m³', whoLimit: 15, maxScale: 50 },
  no2: { label: 'NO₂', unit: 'µg/m³', whoLimit: 25, maxScale: 90 },
  o3: { label: 'O₃', unit: 'µg/m³', whoLimit: 100, maxScale: 160 },
  pah: { label: 'PAH', unit: 'ng/m³', whoLimit: 1.0, maxScale: 4.5 },
}