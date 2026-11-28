import { Map } from 'lucide-react'
import { useEffect, useRef } from 'react'
import L from 'leaflet'
import { POLLUTANT_META, POLLUTANTS } from '../../mocks/lecceStations'
import { classifyRatio, getPollutantRatio } from '../../utils/airQualityScale'
import { interpolateIdwAtPoint } from '../../hooks/useIdwInterpolation'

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

        const geoStations = (this._stations || []).filter(
          (s) => s.lat != null && s.lon != null && this._getMetric(s) != null
        )
        if (geoStations.length === 0) return

        const points = geoStations.map((s) => ({
          lat: s.lat,
          lon: s.lon,
          value: this._getMetric(s),
        }))

        const cellSize = 10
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

    const geoStations = (stations || []).filter((s) => s.lat != null && s.lon != null)

    geoStations.forEach((station) => {
      const metricVal = getStationMetric(station)
      const ratio = getPollutantRatio(activePollutant, metricVal)
      const statusInfo = classifyRatio(ratio)
      const isSelected = station.device_id === selectedStationId
      const meta = POLLUTANT_META[activePollutant]

      const marker = L.circleMarker([station.lat, station.lon], {
        radius: isSelected ? 11 : 8,
        fillColor: statusInfo.hex,
        color: isSelected ? '#18261f' : '#fdfcf9',
        weight: isSelected ? 3 : 2,
        opacity: 1,
        fillOpacity: station.status === 'ONLINE' ? 0.95 : 0.55,
      })

      marker.bindTooltip(
        `<strong>${station.name}</strong><br/>${meta.label}: <strong>${metricVal} ${meta.unit}</strong>`,
        { direction: 'top' }
      )

      marker.on('click', () => {
        onSelectStation?.(station)
      })

      marker.addTo(markersLayerRef.current)
    })
  }, [stations, activePollutant, selectedStationId])

  return (
    <div className="bg-surface border border-line rounded-[var(--radius-xl2)] shadow-[var(--shadow-card)] overflow-hidden">
      <div className="p-4 border-b border-line-2 flex flex-wrap items-center justify-between gap-3 bg-bg-soft/60">
        <div>
          <div className="flex items-center gap-2">
            <Map size={17} className="text-primary" />
            <h2 className="text-base font-bold text-ink">
              Mappa Inquinanti Urbani
            </h2>
          </div>
          <p className="text-xs text-ink-2">
            Seleziona un inquinante per visualizzare la distribuzione interpolata. Scegli su una stazione per vedere i valori esatti misurati in quel punto.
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

      <div className="px-4 py-3 border-t border-line-2 bg-bg-soft flex flex-wrap items-center justify-between gap-3 text-xs text-ink-2">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-success inline-block" /> Buona (&lt; 0.65 soglia)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-warning inline-block" /> Moderata (0.65–1.0)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-danger-soft inline-block" /> Elevata (1.0–1.5)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-danger inline-block" /> Critica (&gt; 1.5)
          </span>
        </div>
        <span className="text-ink-3">
          Stazioni mappate: {stations.filter((s) => s.lat != null && s.lon != null).length}
        </span>
      </div>
    </div>
  )
}