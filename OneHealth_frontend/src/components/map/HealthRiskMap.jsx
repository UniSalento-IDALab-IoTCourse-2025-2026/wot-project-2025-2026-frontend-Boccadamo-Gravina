import { useEffect, useRef } from 'react'
import L from 'leaflet'
import { BrainCircuit } from 'lucide-react'
import { classifyRiskScore } from '../../utils/airQualityScale'
import { interpolateIdwAtPoint } from '../../hooks/useIdwInterpolation'
import { getReferenceTimestamp, isStationEligible } from '../../hooks/useHealthRisk'

const LECCE_CENTER = [40.3535, 18.174]

export default function HealthRiskMap({
  stations,
  scoresByStation = {},
  loading = false,
  error = null,
  selectedStationId,
  onSelectStation,
  isAdmin = false,
}) {
  const containerRef = useRef(null)
  const mapRef = useRef(null)
  const canvasLayerRef = useRef(null)
  const markersLayerRef = useRef(null)
  const scoresRef = useRef(scoresByStation)

  useEffect(() => {
    scoresRef.current = scoresByStation
  }, [scoresByStation])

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

        const list = Array.isArray(this._stations) ? this._stations : []
        const referenceTs = getReferenceTimestamp(list)
        const currentScores = scoresRef.current || {}

        const points = list
          .filter(
            (s) =>
              isStationEligible(s, referenceTs) &&
              currentScores[s.device_id]?.score != null &&
              Number.isFinite(Number(currentScores[s.device_id].score))
          )
          .map((s) => ({
            lat: s.lat,
            lon: s.lon,
            value: Number(currentScores[s.device_id].score),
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

    const list = Array.isArray(stations) ? stations : []
    const referenceTs = getReferenceTimestamp(list)

    const visibleStations = list.filter((s) => {
      if (s.lat == null || s.lon == null || !s.sensors) return false
      const eligible = isStationEligible(s, referenceTs)
      const hasScore =
        scoresByStation[s.device_id]?.score != null &&
        Number.isFinite(Number(scoresByStation[s.device_id].score))

      if (isAdmin) return true
      return eligible && hasScore
    })

    visibleStations.forEach((station) => {
      const eligible = isStationEligible(station, referenceTs)
      const entry = scoresByStation[station.device_id]
      const hasScore = entry?.score != null && Number.isFinite(Number(entry.score))
      const score = hasScore ? Number(entry.score) : null
      const info = score != null ? classifyRiskScore(score) : classifyRiskScore(0)
      const isSelected = station.device_id === selectedStationId
      const isActive = eligible && hasScore

      const marker = L.circleMarker([station.lat, station.lon], {
        radius: isSelected ? 11 : 8,
        fillColor: isActive ? info.hex : '#8d99ae',
        color: isSelected ? '#18261f' : '#fdfcf9',
        weight: isSelected ? 3 : 2,
        opacity: 1,
        fillOpacity: isActive ? 0.95 : 0.55,
      })

      const tooltipBody = isActive
        ? `Health Risk Score: <strong>${score}/100</strong> (${info.label})`
        : 'Esclusa da mappa IDW (stazione offline, dato &gt; 3h o sensori incompleti)'

      marker.bindTooltip(
        `<strong>${station.name}</strong><br/>${tooltipBody}`,
        { direction: 'top' }
      )

      marker.on('click', () => onSelectStation?.(station))
      marker.addTo(markersLayerRef.current)
    })
  }, [stations, scoresByStation, selectedStationId, isAdmin])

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
        {loading && (
          <span className="text-xs font-medium text-ink-2">Calcolo ML in corso...</span>
        )}
        {!loading && error && (
          <span className="text-xs font-medium text-danger">{error}</span>
        )}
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