import { useEffect, useRef } from 'react'
import L from 'leaflet'
import { BrainCircuit } from 'lucide-react'
import { estimateHealthRiskScore } from '../../mocks/mockDataStore'
import { classifyRiskScore } from '../../utils/airQualityScale'
import { interpolateIdwAtPoint } from '../../hooks/useIdwInterpolation'

const LECCE_CENTER = [40.3535, 18.174]

export default function HealthRiskMap({
  stations,
  selectedStationId,
  onSelectStation,
}) {
  const containerRef = useRef(null)
  const mapRef = useRef(null)
  const canvasLayerRef = useRef(null)
  const markersLayerRef = useRef(null)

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

    const RiskIdwLayer = L.Layer.extend({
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

        const points = (this._stations || [])
          .filter((s) => s.lat != null && s.lon != null && s.sensors)
          .map((s) => ({
            lat: s.lat,
            lon: s.lon,
            value: estimateHealthRiskScore(s.sensors),
          }))

        if (points.length === 0) return

        const cellSize = 10
        for (let y = 0; y < height; y += cellSize) {
          for (let x = 0; x < width; x += cellSize) {
            const latLng = this._map.containerPointToLatLng([x + cellSize / 2, y + cellSize / 2])
            const val = interpolateIdwAtPoint(latLng.lat, latLng.lng, points, 2, 7.5)
            if (val != null) {
              ctx.fillStyle = classifyRiskScore(val).rgba
              ctx.fillRect(x, y, cellSize, cellSize)
            }
          }
        }
      },
      updateStations(stationsList) {
        this._stations = stationsList
        if (this._map) this._redraw()
      },
    })

    const layer = new RiskIdwLayer()
    layer.addTo(map)
    canvasLayerRef.current = layer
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
      canvasLayerRef.current.updateStations(stations)
    }

    if (!markersLayerRef.current || !mapRef.current) return
    markersLayerRef.current.clearLayers()

    ;(stations || [])
      .filter((s) => s.lat != null && s.lon != null && s.sensors)
      .forEach((station) => {
        const score = estimateHealthRiskScore(station.sensors)
        const info = classifyRiskScore(score)
        const isSelected = station.device_id === selectedStationId

        const marker = L.circleMarker([station.lat, station.lon], {
          radius: isSelected ? 11 : 8,
          fillColor: info.hex,
          color: isSelected ? '#18261f' : '#fdfcf9',
          weight: isSelected ? 3 : 2,
          opacity: 1,
          fillOpacity: 0.95,
        })

        marker.bindTooltip(
          `<strong>${station.name}</strong><br/>Health Risk Score: <strong>${score}/100</strong> (${info.label})`,
          { direction: 'top' }
        )

        marker.on('click', () => onSelectStation?.(station))
        marker.addTo(markersLayerRef.current)
      })
  }, [stations, selectedStationId])

  return (
    <div className="bg-surface border border-line rounded-[var(--radius-xl2)] shadow-[var(--shadow-card)] overflow-hidden">
      <div className="p-4 border-b border-line-2 flex flex-wrap items-center justify-between gap-3 bg-bg-soft/60">
        <div>
          <div className="flex items-center gap-2">
            <BrainCircuit size={17} className="text-primary" />
            <h2 className="text-base font-bold text-ink">
              Mappa Health Risk Score
            </h2>
          </div>
          <p className="text-xs text-ink-2">
            Inferenza puntuale per stazione (0–100) seguita da interpolazione spaziale
          </p>
        </div>
      </div>

      <div ref={containerRef} className="h-[340px] w-full z-0" />

      <div className="px-4 py-3 border-t border-line-2 bg-bg-soft flex flex-wrap items-center gap-4 text-xs text-ink-2">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-success inline-block" /> Basso (&lt; 35)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-warning inline-block" /> Moderato (35–59)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-danger-soft inline-block" /> Elevato (60–79)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-danger inline-block" /> Critico (≥ 80)
        </span>
      </div>
    </div>
  )
}