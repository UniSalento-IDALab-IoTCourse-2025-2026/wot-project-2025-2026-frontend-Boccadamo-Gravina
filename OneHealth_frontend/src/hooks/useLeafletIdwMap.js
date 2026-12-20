import { useEffect, useRef } from 'react'
import L from 'leaflet'
import { interpolateIdwAtPoint } from '../utils/idw'
import { getMeasurementCoords, getReferenceTimestamp, isStationEligible } from '../utils/measurementRules'


export const LECCE_CENTER = [40.3535, 18.174]

export function useLeafletIdwMap({
  containerRef,
  stations,
  selectedStationId,
  onSelectStation,
  isAdmin = false,
  getStationValue,          // (station) => number | null
  getStationCoords = getMeasurementCoords, // (station) => { lat, lon } | null
  getIdwColor,              // (interpolatedValue) => rgbaString | null
  getMarkerPresentation,    // (station, { eligible, hasVal, value, isSelected }) => { isActive, fillColor, tooltipHtml }
  isStationEligibleFn = isStationEligible, // (station, referenceTs) => boolean
  idwOptions = { power: 1.4, maxRadius: 7.5, cellSize: 4 },
  onMapClick,               // opzionale: ({ lat, lon }) => void, click su un punto libero della mappa
  overlays,                 // opzionale: [{ key, lat, lon, radiusM?, style, tooltipHtml?, onClick? }]
}) {
  const mapRef = useRef(null)
  const canvasLayerRef = useRef(null)
  const markersLayerRef = useRef(null)
  const overlaysLayerRef = useRef(null)
  const configRef = useRef({})

  configRef.current = {
    stations,
    selectedStationId,
    onSelectStation,
    isAdmin,
    getStationValue,
    getStationCoords,
    getIdwColor,
    getMarkerPresentation,
    isStationEligibleFn,
    idwOptions,
    onMapClick,
  }

  const hasMapClick = typeof onMapClick === 'function'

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

    // Overlay opzionali (es. aree d'influenza What-If)
    const overlaysGroup = L.layerGroup().addTo(map)
    overlaysLayerRef.current = overlaysGroup

    const markersGroup = L.layerGroup().addTo(map)
    markersLayerRef.current = markersGroup

    map.on('click', (e) => {
      configRef.current.onMapClick?.({ lat: e.latlng.lat, lon: e.latlng.lng })
    })

    const CanvasIdwLayer = L.Layer.extend({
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
        const { width, height } = this._canvas
        ctx.clearRect(0, 0, width, height)

        const {
          stations: listProp,
          getStationValue: getVal,
          getStationCoords: getCoords,
          getIdwColor: getColor,
          isStationEligibleFn: checkEligible,
          idwOptions: { power, maxRadius, cellSize },
        } = configRef.current

        const list = Array.isArray(listProp) ? listProp : []
        const referenceTs = getReferenceTimestamp(list)

        const points = list
          .filter((s) => {
            if (!getCoords?.(s) || !checkEligible(s, referenceTs)) return false
            const raw = getVal?.(s)
            return raw != null && Number.isFinite(Number(raw))
          })
          .map((s) => {
            const coords = getCoords(s)
            return {
              lat: coords.lat,
              lon: coords.lon,
              value: Number(getVal(s)),
            }
          })

        if (points.length === 0) return

        for (let y = 0; y < height; y += cellSize) {
          for (let x = 0; x < width; x += cellSize) {
            const latLng = this._map.containerPointToLatLng([x + cellSize / 2, y + cellSize / 2])
            const val = interpolateIdwAtPoint(latLng.lat, latLng.lng, points, power, maxRadius)
            const rgba = getColor?.(val)
            if (rgba) {
              ctx.fillStyle = rgba
              ctx.fillRect(x, y, cellSize, cellSize)
            }
          }
        }
      },
      redraw() {
        if (this._map) this._redraw()
      },
    })

    const layer = new CanvasIdwLayer()
    layer.addTo(map)
    canvasLayerRef.current = layer
    mapRef.current = map

    return () => {
      map.remove()
      mapRef.current = null
      canvasLayerRef.current = null
      markersLayerRef.current = null
      overlaysLayerRef.current = null
    }
  }, [containerRef])

  // Cursore a mirino quando il click sulla mappa ha un effetto
  useEffect(() => {
    const container = mapRef.current?.getContainer()
    if (!container) return
    container.style.cursor = hasMapClick ? 'crosshair' : ''
  }, [hasMapClick])

  useEffect(() => {
    const group = overlaysLayerRef.current
    if (!group) return
    group.clearLayers()

    for (const ov of Array.isArray(overlays) ? overlays : []) {
      const clickable = typeof ov.onClick === 'function'
      const options = {
        ...ov.style,
        interactive: clickable || Boolean(ov.tooltipHtml),
        bubblingMouseEvents: false,
      }
      const layer =
        ov.radiusM != null
          ? L.circle([ov.lat, ov.lon], { ...options, radius: ov.radiusM })
          : L.circleMarker([ov.lat, ov.lon], options)

      if (ov.tooltipHtml) layer.bindTooltip(ov.tooltipHtml, { direction: 'top' })
      if (clickable) layer.on('click', () => ov.onClick())
      layer.addTo(group)
      // Le aree vanno sotto ai marker (stazioni e centri), che restano cliccabili
      if (ov.radiusM != null) layer.bringToBack()
    }
  }, [overlays])

  useEffect(() => {
    canvasLayerRef.current?.redraw()

    if (!markersLayerRef.current || !mapRef.current) return
    markersLayerRef.current.clearLayers()

    const list = Array.isArray(stations) ? stations : []
    const referenceTs = getReferenceTimestamp(list)

    list.forEach((station) => {
      const coords = getStationCoords?.(station)
      if (!coords) return
      const eligible = isStationEligibleFn(station, referenceTs)
      const rawVal = getStationValue?.(station)
      const hasVal = rawVal != null && Number.isFinite(Number(rawVal))
      const value = hasVal ? Number(rawVal) : null

      if (!isAdmin && (!eligible || !hasVal)) return

      const isSelected = station.device_id === selectedStationId
      const { isActive, fillColor, tooltipHtml } = getMarkerPresentation(station, {
        eligible,
        hasVal,
        value,
        isSelected,
      })

      const marker = L.circleMarker([coords.lat, coords.lon], {
        radius: isSelected ? 11 : 8,
        fillColor: isActive ? fillColor : '#dad6d6',
        color: isSelected ? '#18261f' : '#fdfcf9',
        weight: isSelected ? 3 : 2,
        opacity: 1,
        fillOpacity: isActive ? 0.95 : 0.55,
        bubblingMouseEvents: false, // il click su una stazione non arriva a onMapClick
      })

      marker.bindTooltip(tooltipHtml, { direction: 'top' })
      marker.on('click', () => onSelectStation?.(station))
      marker.addTo(markersLayerRef.current)
    })
  }, [
    stations,
    selectedStationId,
    onSelectStation,
    isAdmin,
    getStationValue,
    getStationCoords,
    getIdwColor,
    getMarkerPresentation,
    isStationEligibleFn,
  ])
}