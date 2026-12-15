import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import { MapPin, RotateCcw, X } from 'lucide-react'
import { LECCE_CENTER } from '../../../hooks/useLeafletIdwMap'

function parseCoord(val) {
  if (val === '' || val == null || String(val).trim() === '') return null
  const num = Number(String(val).trim().replace(',', '.'))
  return Number.isNaN(num) ? NaN : num
}

export default function SensorCoordinatesModal({ device, onClose, onSave }) {
  const [nameInput, setNameInput] = useState(device.station_name || '')
  const [latInput, setLatInput] = useState(device.lat != null ? String(device.lat) : '')
  const [lonInput, setLonInput] = useState(device.lon != null ? String(device.lon) : '')
  const [error, setError] = useState('')

  const mapContainerRef = useRef(null)
  const mapInstanceRef = useRef(null)
  const markerRef = useRef(null)

  useEffect(() => {
    setNameInput(device.station_name || '')
    setLatInput(device.lat != null ? String(device.lat) : '')
    setLonInput(device.lon != null ? String(device.lon) : '')
    setError('')
  }, [device])

  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return

    const initialLat = typeof device.lat === 'number' ? device.lat : LECCE_CENTER[0]
    const initialLon = typeof device.lon === 'number' ? device.lon : LECCE_CENTER[1]

    const map = L.map(mapContainerRef.current).setView([initialLat, initialLon], 13)
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    }).addTo(map)

    const marker = L.circleMarker([initialLat, initialLon], {
      radius: 8,
      color: '#1b4332',
      weight: 2,
      fillColor: '#2d6a4f',
      fillOpacity: 0.9,
    }).addTo(map)

    if (device.lat == null || device.lon == null) {
      marker.setStyle({ opacity: 0.45, fillOpacity: 0.35 })
    }

    map.on('click', (e) => {
      const clickedLat = Math.round(e.latlng.lat * 100000) / 100000
      const clickedLon = Math.round(e.latlng.lng * 100000) / 100000
      setLatInput(String(clickedLat))
      setLonInput(String(clickedLon))
      setError('')
      marker.setLatLng([clickedLat, clickedLon])
      marker.setStyle({ opacity: 1, fillOpacity: 0.9 })
    })

    mapInstanceRef.current = map
    markerRef.current = marker

    const timer = setTimeout(() => map.invalidateSize(), 60)

    return () => {
      clearTimeout(timer)
      map.remove()
      mapInstanceRef.current = null
      markerRef.current = null
    }
  }, [device])

  useEffect(() => {
    if (!markerRef.current || !mapInstanceRef.current) return

    const pLat = parseCoord(latInput)
    const pLon = parseCoord(lonInput)

    if (
      pLat != null &&
      pLon != null &&
      !Number.isNaN(pLat) &&
      !Number.isNaN(pLon) &&
      pLat >= -90 &&
      pLat <= 90 &&
      pLon >= -180 &&
      pLon <= 180
    ) {
      markerRef.current.setLatLng([pLat, pLon])
      markerRef.current.setStyle({ opacity: 1, fillOpacity: 0.9 })
      mapInstanceRef.current.panTo([pLat, pLon], { animate: true })
    } else if (pLat == null && pLon == null) {
      markerRef.current.setLatLng(LECCE_CENTER)
      markerRef.current.setStyle({ opacity: 0.45, fillOpacity: 0.35 })
      mapInstanceRef.current.panTo(LECCE_CENTER, { animate: true })
    }
  }, [latInput, lonInput])

  function handleResetCoordinates() {
    setLatInput('')
    setLonInput('')
    setError('')
  }

  function handleSubmit(e) {
    e.preventDefault()
    const trimmedName = nameInput.trim()
    const normalizedName = trimmedName === '' ? null : trimmedName

    const rawLatEmpty = latInput.trim() === ''
    const rawLonEmpty = lonInput.trim() === ''

    if (rawLatEmpty && rawLonEmpty) {
      onSave({
        station_name: normalizedName,
        lat: null,
        lon: null,
      })
      return
    }

    if (rawLatEmpty || rawLonEmpty) {
      setError('Inserisci sia latitudine che longitudine, oppure lasciale entrambe vuote.')
      return
    }

    const parsedLat = parseCoord(latInput)
    const parsedLon = parseCoord(lonInput)

    if (parsedLat == null || Number.isNaN(parsedLat) || parsedLat < -90 || parsedLat > 90) {
      setError('Latitudine non valida: inserisci un valore tra -90 e 90.')
      return
    }
    if (parsedLon == null || Number.isNaN(parsedLon) || parsedLon < -180 || parsedLon > 180) {
      setError('Longitudine non valida: inserisci un valore tra -180 e 180.')
      return
    }

    onSave({
      station_name: normalizedName,
      lat: Math.round(parsedLat * 100000) / 100000,
      lon: Math.round(parsedLon * 100000) / 100000,
    })
  }

  const hasCoordinates = latInput.trim() !== '' || lonInput.trim() !== ''

  return (
    <div className="fixed inset-0 z-50 bg-ink/40 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div className="w-full max-w-xl bg-surface border border-line rounded-[var(--radius-xl2)] p-5 sm:p-6 shadow-[var(--shadow-card-lg)] space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-ink flex items-center gap-1.5">
              <MapPin size={16} className="text-primary" />
              <span>Configura Sensore - {device.device_id}</span>
            </h2>
            <p className="text-xs text-ink-2 mt-0.5">
              Modifica il nome della postazione e imposta le coordinate cliccando sulla mappa o a mano.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-ink-3 hover:text-ink hover:bg-bg-soft cursor-pointer"
            aria-label="Chiudi modale configurazione sensore"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1">
            <label htmlFor="sensor-name" className="block text-xs font-semibold text-ink">
              Nome postazione <span className="text-ink-3 font-normal">(ID: {device.device_id})</span>
            </label>
            <input
              id="sensor-name"
              type="text"
              value={nameInput}
              onChange={(e) => {
                setNameInput(e.target.value)
                setError('')
              }}
              placeholder="Non impostato (es. Piazza Mazzini)"
              className="w-full rounded-xl bg-bg-soft border border-line px-3 py-2 text-xs sm:text-sm text-ink focus:outline-none focus:border-primary"
            />
          </div>

          <div
            ref={mapContainerRef}
            className="h-56 w-full rounded-xl border border-line overflow-hidden z-0"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label htmlFor="sensor-lat" className="block text-xs font-semibold text-ink">
                Latitudine
              </label>
              <input
                id="sensor-lat"
                type="text"
                value={latInput}
                onChange={(e) => {
                  setLatInput(e.target.value)
                  setError('')
                }}
                placeholder="Non impostata (es. 40.3515)"
                className="w-full rounded-xl bg-bg-soft border border-line px-3 py-2 text-xs sm:text-sm text-ink focus:outline-none focus:border-primary"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="sensor-lon" className="block text-xs font-semibold text-ink">
                Longitudine
              </label>
              <input
                id="sensor-lon"
                type="text"
                value={lonInput}
                onChange={(e) => {
                  setLonInput(e.target.value)
                  setError('')
                }}
                placeholder="Non impostata (es. 18.1750)"
                className="w-full rounded-xl bg-bg-soft border border-line px-3 py-2 text-xs sm:text-sm text-ink focus:outline-none focus:border-primary"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-3">
            <span>Clicca sulla mappa per impostare latitudine e longitudine</span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleResetCoordinates}
                disabled={!hasCoordinates}
                className="inline-flex items-center gap-1 font-semibold text-ink-2 hover:text-ink disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
              >
                <RotateCcw size={12} />
                <span>Rimuovi coordinate</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setLatInput(String(LECCE_CENTER[0]))
                  setLonInput(String(LECCE_CENTER[1]))
                  setError('')
                }}
                className="font-semibold text-primary hover:underline cursor-pointer"
              >
                Centro Lecce
              </button>
            </div>
          </div>

          {error && (
            <p className="text-xs font-medium text-danger bg-severe-soft px-3 py-2 rounded-xl">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-line-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-bg-soft text-ink-2 hover:text-ink border border-line cursor-pointer"
            >
              Annulla
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-primary text-surface hover:bg-secondary cursor-pointer"
            >
              Salva modifiche
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}