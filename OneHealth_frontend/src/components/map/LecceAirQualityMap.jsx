import { Map } from 'lucide-react'
import { useEffect, useRef } from 'react'
import L from 'leaflet'
import { POLLUTANT_META, POLLUTANTS } from '../../mocks/lecceStations'
import { classifyRatio, getPollutantRatio } from '../../utils/airQualityScale'
import { interpolateIdwAtPoint } from '../../hooks/useIdwInterpolation'
import { getReferenceTimestamp, isStationEligible } from '../../hooks/useHealthRisk'

const LECCE_CENTER = [40.3535, 18.174]

function valueToIdwColor(pollutant, value) {
  if (value == null) return null
  const ratio = getPollutantRatio(pollutant, value)
  return classifyRatio(ratio).rgba
}

export default function LecceAirQualityMap({
  stations,
  selectedPollutant,
  onSelectPollutant,
  selectedStationId,
  onSelectStation,
  isAdmin = false,
}) {
  const containerRef = useRef(null)
  const mapRef = useRef(null)
  const canvasLayerRef = useRef(null)
  const markersLayerRef = useRef(null)

  const activePollutant = POLLUTANTS.includes(selectedPollutant) ? selectedPollutant : 'pm25'

  const getStationMetric = (station) => station.sensors?.[activePollutant] ?? null

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return

    const map = L.map(containerRef.current, {
      center: LECCE_CENTER,
      zoom: 13,
      zoomControl: true,
    })

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map)

    const markersGroup = L.layerGroup().addTo(map)
    markersLayerRef.current = markersGroup

    const IdwCanvasLayer = L.Layer.extend({
      onAdd(leafletMap) {
        this._map = leafletMap
        const canvas = L.DomUtil.create('canvas', 'leaflet-zoom-animated')
        canvas.style.pointerEvents = 'none'
        this._canvas = canvas
        leafletMap.getPanes().overlayPane.appendChild(canvas)
        leafletMap.on('moveend zoomend resize', this._reset, this)
        this._reset()
      },
      onRemove(leafletMap) {
        L.DomUtil.remove(this._canvas)
        leafletMap.off('moveend zoomend resize', this._reset, this)
      },
      _reset() {
        const size = this._map.getSize()
        const topLeft = this._map.containerPointToLayerPoint([0, 0])
        L.DomUtil.setPosition(this._canvas, topLeft)
        this._canvas.width = size.x
        this._canvas.height = size.y
        this._redraw()
      },
      _redraw() {
        const ctx = this._canvas.getContext('2d')
        const width = this._canvas.width
        const height = this._canvas.height
        ctx.clearRect(0, 0, width, height)

        const list = Array.isArray(this._stations) ? this._stations : []
        const referenceTs = getReferenceTimestamp(list)

        const eligibleStations = list.filter(
          (s) => isStationEligible(s, referenceTs) && this._getMetric(s) != null
        )
        if (eligibleStations.length === 0) return

        const points = eligibleStations.map((s) => ({
          lat: s.lat,
          lon: s.lon,
          value: Number(this._getMetric(s)),
        }))

        const cellSize = 4
        for (let y = 0; y < height; y += cellSize) {
          for (let x = 0; x < width; x += cellSize) {
            const latLng = this._map.containerPointToLatLng([x + cellSize / 2, y + cellSize / 2])
            const val = interpolateIdwAtPoint(latLng.lat, latLng.lng, points, 2, 7.5)
            const rgba = valueToIdwColor(this._pollutant, val)
            if (rgba) {
              ctx.fillStyle = rgba
              ctx.fillRect(x, y, cellSize, cellSize)
            }
          }
        }
      },
      updateData(stationsList, pollutant, getMetricFn) {
        this._stations = stationsList
        this._pollutant = pollutant
        this._getMetric = getMetricFn
        if (this._map) {
          this._redraw()
        }
      },
    })

    const idwLayer = new IdwCanvasLayer()
    idwLayer.addTo(map)
    canvasLayerRef.current = idwLayer
    mapRef.current = map

    return () => {
      map.remove()
      mapRef.current = null
      canvasLayerRef.current = null
      markersLayerRef.current = null
    }
  }, [])

  useEffect(() => {
    if (canvasLayerRef.current) {
      canvasLayerRef.current.updateData(stations, activePollutant, getStationMetric)
    }

    if (!markersLayerRef.current || !mapRef.current) return
    markersLayerRef.current.clearLayers()

    const list = Array.isArray(stations) ? stations : []
    const referenceTs = getReferenceTimestamp(list)

    const visibleStations = list.filter((s) => {
      if (s.lat == null || s.lon == null) return false
      if (isAdmin) return true
      return isStationEligible(s, referenceTs) && getStationMetric(s) != null
    })

    visibleStations.forEach((station) => {
      const eligible = isStationEligible(station, referenceTs)
      const metricVal = getStationMetric(station)
      const hasMetric = metricVal != null && Number.isFinite(Number(metricVal))
      const isActive = eligible && hasMetric
      const ratio = hasMetric ? getPollutantRatio(activePollutant, metricVal) : 0
      const statusInfo = classifyRatio(ratio)
      const isSelected = station.device_id === selectedStationId
      const meta = POLLUTANT_META[activePollutant]

      const marker = L.circleMarker([station.lat, station.lon], {
        radius: isSelected ? 11 : 8,
        fillColor: isActive ? statusInfo.hex : '#8d99ae',
        color: isSelected ? '#18261f' : '#fdfcf9',
        weight: isSelected ? 3 : 2,
        opacity: 1,
        fillOpacity: isActive ? 0.95 : 0.55,
      })

      const tooltipBody = isActive
        ? `${meta.label}: <strong>${metricVal} ${meta.unit}</strong> (rapporto soglia: <strong>${ratio.toFixed(2)}×</strong>)`
        : hasMetric
          ? `Ultima rilevazione ${meta.label}: <strong>${metricVal} ${meta.unit}</strong> <em>(esclusa da IDW: offline, dato &gt; 3h o sensori incompleti)</em>`
          : 'Esclusa da IDW (offline, dato &gt; 3h o sensori incompleti)'

      marker.bindTooltip(
        `<strong>${station.name}</strong><br/>${tooltipBody}`,
        { direction: 'top' }
      )

      marker.on('click', () => {
        onSelectStation?.(station)
      })

      marker.addTo(markersLayerRef.current)
    })
  }, [stations, activePollutant, selectedStationId, isAdmin])

  const mappedCount = (Array.isArray(stations) ? stations : []).filter((s) => {
    if (s.lat == null || s.lon == null) return false
    if (isAdmin) return true
    const referenceTs = getReferenceTimestamp(stations)
    return isStationEligible(s, referenceTs) && getStationMetric(s) != null
  }).length

  const activeMeta = POLLUTANT_META[activePollutant]

  return (
    <div className="bg-surface border border-line rounded-[var(--radius-xl2)] shadow-[var(--shadow-card)] overflow-hidden">
      <div className="p-4 border-b border-line-2 flex flex-wrap items-center justify-between gap-3 bg-bg-soft/60">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-ink">
              Mappa Inquinanti Urbani
            </h2>
          </div>
          <p className="text-xs text-ink-2">
            Seleziona un inquinante per visualizzare la distribuzione interpolata. Clicca su una stazione per i dettagli.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {POLLUTANTS.map((key) => {
            const active = activePollutant === key
            return (
              <button
                key={key}
                type="button"
                onClick={() => onSelectPollutant(key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-primary text-surface'
                    : 'bg-surface text-ink-2 border border-line hover:text-ink'
                }`}
              >
                {POLLUTANT_META[key].label}
              </button>
            )
          })}
        </div>
      </div>

      <div ref={containerRef} className="h-[410px] w-full z-0" />

      <div className="border-t border-line-2 bg-bg-soft divide-y divide-line-2 text-xs text-ink-2">
        <div className="bg-bg-soft text-xs text-ink-2">
          <div className="px-4 py-2 font-semibold text-ink">
            Rapporto concentrazione misurata / soglia di riferimento: (rif. {activeMeta.label}: {activeMeta.whoLimit} {activeMeta.unit})
          </div>

          <div className="px-4 py-2.5 flex flex-wrap items-center gap-x-4 gap-y-2">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-success inline-block shrink-0" /> Buona (&lt; 0.65×)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-warning inline-block shrink-0" /> Moderata (0.65×–1.0×)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-danger-soft inline-block shrink-0" /> Elevata (1.0×–1.5×)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-danger inline-block shrink-0" /> Critica (&gt; 1.5×)
            </span>
          </div>
        </div>
        

        <div className="px-4 py-2 text-ink-3">
          Stazioni mappate: <strong className="text-ink-2">{mappedCount}</strong>
        </div>
      </div>
    </div>
  )
}