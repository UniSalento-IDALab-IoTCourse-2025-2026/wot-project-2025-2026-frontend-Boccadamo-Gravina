import { POLLUTANT_META, POLLUTANTS } from '../constants/pollutants'
import { EFFECT_FORMULA_TEXT, INFLUENCE_THRESHOLD, INTERVENTION_TYPES_BY_ID } from '../constants/interventions'
import { classifyRiskScore, getStationDisplayName } from './airQualityScale'
import { buildDalyBreakdown, distanceKm, formatPct, getInterventionChanges, percentChange } from './whatIf'

/**
 * Report della simulazione What-If come file HTML autonomo (nessuna risorsa esterna):
 * si apre in qualunque browser e, con il pulsante "Stampa / Salva PDF", diventa un PDF.
 */

const POLLUTANT_COLORS = { pm25: '#f97316', no2: '#0ea5e9', o3: '#8b5cf6', pah: '#ec4899' }

function esc(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function fmt(value, decimals = 1) {
  return value == null || !Number.isFinite(Number(value)) ? '–' : Number(value).toFixed(decimals)
}

function fmtDate(ts) {
  if (ts == null) return 'n.d.'
  return new Intl.DateTimeFormat('it-IT', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(ts))
}

function fmtChange(value) {
  const pct = Math.round(value * 100)
  if (pct === 0) return '0%'
  return `${pct > 0 ? '+' : '−'}${Math.abs(pct)}%`
}

function deltaClass(pct) {
  if (pct == null || Math.abs(pct) < 0.05) return 'neutral'
  return pct < 0 ? 'better' : 'worse'
}

function decimalsFor(key) {
  return key === 'pah' ? 3 : 1
}

// ---------- Mappa ----------

const MAP_W = 960
const MAP_H = 560
const TILE_SIZE = 256
const TILE_URL = (z, x, y) => `https://tile.openstreetmap.org/${z}/${x}/${y}.png`
const TILE_TIMEOUT_MS = 8000
const MIN_PAD_KM = 0.6 // margine minimo, per vedere un po' di città attorno ai punti

function getMapPoints(rows, interventions) {
  return [
    ...rows.map((r) => ({ lat: r.coords.lat, lon: r.coords.lon, padKm: MIN_PAD_KM })),
    ...interventions.map((iv) => ({ lat: iv.lat, lon: iv.lon, padKm: Math.max(iv.radiusKm * 2, MIN_PAD_KM) })),
  ]
}

// Web Mercator, come le tile di OpenStreetMap
const mercX = (lon, z) => ((lon + 180) / 360) * TILE_SIZE * 2 ** z
const mercY = (lat, z) => {
  const s = Math.sin((lat * Math.PI) / 180)
  return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * TILE_SIZE * 2 ** z
}

function loadTile(url) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous' // serve per poter esportare il canvas come immagine
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error(`Tile non caricata: ${url}`))
    img.src = url
  })
}

/**
 * Compone le tile OpenStreetMap dell'area di stazioni e interventi in un'unica immagine
 * (data URL JPEG) da incorporare nel report, così il file resta autonomo anche offline.
 * Restituisce null se le tile non si caricano (offline, CORS, timeout): il report usa
 * allora la mappa schematica senza sfondo.
 */
export async function loadBaseMap(rows, interventions) {
  const points = getMapPoints(rows, interventions)
  if (points.length === 0) return null

  let minLat = Infinity
  let maxLat = -Infinity
  let minLon = Infinity
  let maxLon = -Infinity
  for (const p of points) {
    const dLat = p.padKm / 111.32
    const dLon = p.padKm / (111.32 * Math.cos((p.lat * Math.PI) / 180))
    minLat = Math.min(minLat, p.lat - dLat)
    maxLat = Math.max(maxLat, p.lat + dLat)
    minLon = Math.min(minLon, p.lon - dLon)
    maxLon = Math.max(maxLon, p.lon + dLon)
  }

  // Zoom più alto in cui l'area entra nell'immagine
  let z = 10
  for (let cand = 17; cand >= 10; cand -= 1) {
    const w = mercX(maxLon, cand) - mercX(minLon, cand)
    const h = mercY(minLat, cand) - mercY(maxLat, cand)
    if (w <= MAP_W && h <= MAP_H) {
      z = cand
      break
    }
  }

  const centerX = (mercX(minLon, z) + mercX(maxLon, z)) / 2
  const centerY = (mercY(minLat, z) + mercY(maxLat, z)) / 2
  const left = centerX - MAP_W / 2
  const top = centerY - MAP_H / 2

  const canvas = document.createElement('canvas')
  canvas.width = MAP_W
  canvas.height = MAP_H
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#f2efe9'
  ctx.fillRect(0, 0, MAP_W, MAP_H)

  const jobs = []
  for (let tx = Math.floor(left / TILE_SIZE); tx <= Math.floor((left + MAP_W) / TILE_SIZE); tx += 1) {
    for (let ty = Math.floor(top / TILE_SIZE); ty <= Math.floor((top + MAP_H) / TILE_SIZE); ty += 1) {
      jobs.push(
        loadTile(TILE_URL(z, tx, ty)).then((img) => {
          ctx.drawImage(img, tx * TILE_SIZE - left, ty * TILE_SIZE - top)
        })
      )
    }
  }

  const timeout = new Promise((_, reject) =>
    setTimeout(() => reject(new Error('Timeout tile mappa')), TILE_TIMEOUT_MS)
  )

  try {
    await Promise.race([Promise.all(jobs), timeout])
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85) // lancia se il canvas è "tainted"
    const centerLat = (minLat + maxLat) / 2
    const metersPerPx = (156543.03392 * Math.cos((centerLat * Math.PI) / 180)) / 2 ** z
    return {
      dataUrl,
      W: MAP_W,
      H: MAP_H,
      pxPerKm: 1000 / metersPerPx,
      project: (lat, lon) => ({ px: mercX(lon, z) - left, py: mercY(lat, z) - top }),
    }
  } catch (err) {
    console.warn('Sfondo mappa non disponibile per il report:', err)
    return null
  }
}

// Proiezione equirettangolare locale, usata se lo sfondo non è disponibile
function buildSchematicFrame(points) {
  const lat0 = points.reduce((s, p) => s + p.lat, 0) / points.length
  const kmPerDegLon = 111.32 * Math.cos((lat0 * Math.PI) / 180)
  const toKm = (lat, lon) => ({ x: lon * kmPerDegLon, y: -lat * 111.32 })

  let minX = Infinity
  let maxX = -Infinity
  let minY = Infinity
  let maxY = -Infinity
  for (const p of points) {
    const { x, y } = toKm(p.lat, p.lon)
    minX = Math.min(minX, x - p.padKm)
    maxX = Math.max(maxX, x + p.padKm)
    minY = Math.min(minY, y - p.padKm)
    maxY = Math.max(maxY, y + p.padKm)
  }

  const W = MAP_W
  const H = MAP_H
  const spanKm = Math.max(maxX - minX, ((maxY - minY) * W) / H, 0.5)
  const pxPerKm = W / spanKm
  const cx = (minX + maxX) / 2
  const cy = (minY + maxY) / 2
  const project = (lat, lon) => {
    const { x, y } = toKm(lat, lon)
    return { px: W / 2 + (x - cx) * pxPerKm, py: H / 2 + (y - cy) * pxPerKm }
  }
  return { dataUrl: null, W, H, pxPerKm, project }
}

function buildMapSvg(rows, interventions, risk, baseMap) {
  const points = getMapPoints(rows, interventions)
  if (points.length === 0) return ''

  const { dataUrl, W, H, pxPerKm: scale, project } = baseMap || buildSchematicFrame(points)
  const spanKm = W / scale

  const parts = []

  if (dataUrl) {
    parts.push(`<image href="${dataUrl}" x="0" y="0" width="${W}" height="${H}" />`)
    parts.push(
      `<text class="attribution" x="${W - 8}" y="${H - 8}">© OpenStreetMap contributors</text>`
    )
  }

  // Barra di scala
  const scaleKm = spanKm > 6 ? 2 : spanKm > 2.5 ? 1 : 0.5
  parts.push(
    `<g class="scale"><line x1="16" y1="${H - 18}" x2="${16 + scaleKm * scale}" y2="${H - 18}" />` +
      `<text x="16" y="${H - 24}">${scaleKm} km</text></g>`
  )

  interventions.forEach((iv, idx) => {
    const type = INTERVENTION_TYPES_BY_ID[iv.typeId]
    const color = type?.color || '#64748b'
    const { px, py } = project(iv.lat, iv.lon)
    const r = iv.radiusKm * scale
    parts.push(
      `<circle cx="${px}" cy="${py}" r="${r * 2}" fill="none" stroke="${color}" stroke-dasharray="4 5" stroke-width="1.2" />` +
        `<circle cx="${px}" cy="${py}" r="${r}" fill="${color}" fill-opacity="0.15" stroke="${color}" stroke-width="1.6" />` +
        `<circle cx="${px}" cy="${py}" r="9" fill="${color}" stroke="#0f172a" stroke-width="1.5" />` +
        `<text class="iv-num" x="${px}" y="${py + 3.5}">${idx + 1}</text>`
    )
  })

  for (const r of rows) {
    const { px, py } = project(r.coords.lat, r.coords.lon)
    const entry = risk[r.device_id]
    const fill = entry ? classifyRiskScore(entry.scenario.score).hex : '#cbd5e1'
    parts.push(
      `<circle cx="${px}" cy="${py}" r="6.5" fill="${fill}" stroke="#ffffff" stroke-width="2" />` +
        `<text class="st-label" x="${px + 10}" y="${py + 4}">${esc(getStationDisplayName(r.station))}</text>`
    )
  }

  return `<svg viewBox="0 0 ${W} ${H}" class="map" role="img" aria-label="Mappa di interventi e stazioni">${parts.join('')}</svg>`
}

// ---------- Sezioni ----------

function kpiCard(label, before, after, delta, cls, hint = '') {
  return `<div class="kpi"><div class="kpi-label">${esc(label)}</div>
    <div class="kpi-value">${esc(before)} <span class="arrow">→</span> ${esc(after)}</div>
    <div class="kpi-delta ${cls}">${esc(delta)}</div>${hint ? `<div class="hint">${esc(hint)}</div>` : ''}</div>`
}

function buildSummary(summary) {
  const scoreDelta =
    summary.meanScoreBefore != null && summary.meanScoreAfter != null
      ? summary.meanScoreAfter - summary.meanScoreBefore
      : null
  return `<div class="kpis">
    ${kpiCard(
      'Health Risk Score medio',
      fmt(summary.meanScoreBefore),
      fmt(summary.meanScoreAfter),
      scoreDelta == null ? '–' : `${scoreDelta > 0 ? '+' : ''}${scoreDelta.toFixed(1)} punti`,
      deltaClass(scoreDelta),
      `Su ${summary.stationsRiskEligible} stazioni con tutti i sensori`
    )}
    ${kpiCard(
      'DALY stimati (somma stazioni)',
      fmt(summary.totalDalyBefore, 0),
      fmt(summary.totalDalyAfter, 0),
      formatPct(summary.dalyPct),
      deltaClass(summary.dalyPct)
    )}
  </div>`
}

function buildInterventions(interventions, rows) {
  if (interventions.length === 0) {
    return '<p class="muted">Nessun intervento piazzato: prima e dopo coincidono.</p>'
  }

  const sources = new Map()
  let anyEstimated = false

  const body = interventions
    .map((iv, idx) => {
      const type = INTERVENTION_TYPES_BY_ID[iv.typeId]
      const changes = getInterventionChanges(iv)
      for (const src of type?.sources || []) sources.set(src.url, src.label)

      const involved = rows.filter((r) =>
        r.influences.some((inf) => inf.id === iv.id && inf.weight >= INFLUENCE_THRESHOLD)
      )
      const nearest = rows
        .map((r) => ({ r, d: distanceKm(r.coords.lat, r.coords.lon, iv.lat, iv.lon) }))
        .sort((a, b) => a.d - b.d)[0]

      const cells = POLLUTANTS.map((key) => {
        const estimated = type?.estimated?.includes(key) && changes[key] !== 0
        if (estimated) anyEstimated = true
        const cls = changes[key] === 0 ? 'neutral' : changes[key] < 0 ? 'better' : 'worse'
        return `<td class="num ${cls}">${fmtChange(changes[key])}${estimated ? '<sup>*</sup>' : ''}</td>`
      }).join('')

      return `<tr>
        <td><span class="dot" style="background:${type?.color || '#64748b'}"></span>${idx + 1}</td>
        <td><strong>${esc(type?.label ?? iv.typeId)}</strong>${
          iv.description?.trim() ? `<div class="desc">${esc(iv.description.trim())}</div>` : ''
        }</td>
        <td class="num">${iv.lat.toFixed(5)}, ${iv.lon.toFixed(5)}${
          nearest ? `<div class="hint">${fmt(nearest.d, 2)} km da ${esc(getStationDisplayName(nearest.r.station))}</div>` : ''
        }</td>
        <td class="num">${iv.radiusKm.toFixed(1)} km</td>
        <td class="num">${Math.round(iv.intensity * 100)}%</td>
        ${cells}
      </tr>`
    })
    .join('')

  const sourcesHtml = sources.size
    ? `<h3>Fonti dei coefficienti</h3><ul class="sources">${[...sources.entries()]
        .map(([url, label]) => `<li><a href="${esc(url)}">${esc(label)}</a></li>`)
        .join('')}</ul>`
    : ''

  return `<table>
    <thead><tr>
      <th>#</th><th>Intervento</th><th>Posizione</th><th>Raggio</th><th>Intensità</th>
      ${POLLUTANTS.map((k) => `<th class="num">${esc(POLLUTANT_META[k].label)}</th>`).join('')}
    </tr></thead>
    <tbody>${body}</tbody>
  </table>
  <p class="hint">Variazione delle concentrazioni al centro dell’intervento, già scalata per l’intensità.
  ${anyEstimated ? '<sup>*</sup> Valore stimato: le fonti citate non misurano direttamente questo inquinante.' : ''}</p>
  ${sourcesHtml}`
}

function buildPollutantMeans(summary) {
  return `<table>
    <thead><tr><th>Inquinante</th><th class="num">Media prima</th><th class="num">Media dopo</th><th class="num">Variazione</th><th class="num">Riferimento</th></tr></thead>
    <tbody>${POLLUTANTS.map((key) => {
      const p = summary.pollutants[key]
      const meta = POLLUTANT_META[key]
      const d = decimalsFor(key)
      return `<tr>
        <td>${esc(meta.label)} <span class="muted">(${esc(meta.unit)})</span></td>
        <td class="num">${fmt(p.before, d)}</td>
        <td class="num">${fmt(p.after, d)}</td>
        <td class="num ${deltaClass(p.pct)}">${formatPct(p.pct)}</td>
        <td class="num muted">${meta.whoLimit} ${esc(meta.unit)}</td>
      </tr>`
    }).join('')}</tbody>
  </table>`
}

function stackedBar(label, breakdown) {
  const segments = breakdown.items
    .filter((it) => it.share > 0)
    .map(
      (it) =>
        `<div class="seg" style="width:${it.share}%;background:${POLLUTANT_COLORS[it.key]}" title="${esc(
          POLLUTANT_META[it.key].label
        )} ${it.share.toFixed(1)}%"></div>`
    )
    .join('')
  return `<div class="bar-row"><span class="bar-label">${esc(label)}</span><div class="bar">${segments}</div><span class="bar-total">${breakdown.total.toFixed(0)} DALY</span></div>`
}

function buildRiskBreakdown(rows, risk) {
  const entries = rows.map((r) => risk[r.device_id]).filter(Boolean)
  if (entries.length === 0) return '<p class="muted">Nessun risultato ML disponibile.</p>'
  const before = buildDalyBreakdown(entries.map((e) => e.baseline))
  const after = buildDalyBreakdown(entries.map((e) => e.scenario))

  return `${stackedBar('Prima', before)}${stackedBar('Dopo', after)}
  <div class="legend">${POLLUTANTS.map(
    (k) => `<span><span class="dot" style="background:${POLLUTANT_COLORS[k]}"></span>${esc(POLLUTANT_META[k].label)}</span>`
  ).join('')}</div>
  <table>
    <thead><tr><th>Inquinante</th><th class="num">Quota prima → dopo</th><th class="num">DALY prima → dopo</th><th class="num">Variazione</th></tr></thead>
    <tbody>${before.items
      .map((it, idx) => {
        const a = after.items[idx]
        const pct = percentChange(it.daly, a.daly)
        return `<tr>
          <td><span class="dot" style="background:${POLLUTANT_COLORS[it.key]}"></span>${esc(POLLUTANT_META[it.key].label)}</td>
          <td class="num">${it.share.toFixed(1)}% → ${a.share.toFixed(1)}%</td>
          <td class="num">${it.daly.toFixed(1)} → ${a.daly.toFixed(1)}</td>
          <td class="num ${deltaClass(pct)}">${formatPct(pct)}</td>
        </tr>`
      })
      .join('')}</tbody>
  </table>`
}

function riskCell(score) {
  if (score == null) return '–'
  const info = classifyRiskScore(score)
  return `<span class="dot" style="background:${info.hex}"></span>${fmt(score)} <span class="muted">${esc(info.label.replace('Rischio ', ''))}</span>`
}

function buildStations(rows, risk) {
  return `<table class="stations">
    <thead><tr>
      <th>Stazione</th><th class="num">Score prima</th><th class="num">Score dopo</th><th class="num">Δ DALY</th>
      ${POLLUTANTS.map((k) => `<th class="num">${esc(POLLUTANT_META[k].label)} <span class="muted">${esc(POLLUTANT_META[k].unit)}</span></th>`).join('')}
    </tr></thead>
    <tbody>${rows
      .map((r) => {
        const entry = risk[r.device_id]
        const dalyPct = entry ? percentChange(entry.baseline.totalDaly, entry.scenario.totalDaly) : null
        const notes = [
          !r.isInfluenced ? 'fuori area' : null,
          !r.riskEligible
            ? `sensori incompleti (mancano ${r.missingPollutants.map((k) => POLLUTANT_META[k].label).join(', ')})`
            : null,
        ].filter(Boolean)

        const riskCells = r.riskEligible
          ? `<td class="num">${riskCell(entry?.baseline.score)}</td>
             <td class="num">${riskCell(entry?.scenario.score)}</td>
             <td class="num ${deltaClass(dalyPct)}">${formatPct(dalyPct)}</td>`
          : '<td colspan="3" class="muted center">non nel calcolo del rischio</td>'

        const pollutantCells = POLLUTANTS.map((key) => {
          if (r.baseline[key] == null) return '<td class="num muted">n.d.</td>'
          const d = decimalsFor(key)
          const pct = percentChange(r.baseline[key], r.scenario[key])
          return `<td class="num">${fmt(r.baseline[key], d)} → ${fmt(r.scenario[key], d)}<div class="${deltaClass(pct)}">${formatPct(pct)}</div></td>`
        }).join('')

        return `<tr>
          <td><strong>${esc(getStationDisplayName(r.station))}</strong>${
            notes.length ? `<div class="hint">${esc(notes.join(' - '))}</div>` : ''
          }</td>
          ${riskCells}${pollutantCells}
        </tr>`
      })
      .join('')}</tbody>
  </table>`
}

const STYLES = `
  * { box-sizing: border-box; }
  body { font-family: system-ui, -apple-system, "Segoe UI", sans-serif; color: #18261f; background: #f5f3ec; margin: 0; line-height: 1.45; }
  main { max-width: 1040px; margin: 0 auto; padding: 32px 28px 48px; background: #fdfcf9; }
  header { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; border-bottom: 2px solid #2d6a4f; padding-bottom: 14px; margin-bottom: 8px; }
  h1 { font-size: 22px; margin: 0 0 4px; } h1 span { color: #2d6a4f; }
  h2 { font-size: 16px; margin: 28px 0 10px; color: #1b4332; border-bottom: 1px solid #e2e4dc; padding-bottom: 4px; }
  h3 { font-size: 13px; margin: 14px 0 6px; }
  .meta { font-size: 12px; color: #495c52; }
  .print-btn { background: #2d6a4f; color: #fff; border: 0; border-radius: 8px; padding: 8px 14px; font-weight: 600; cursor: pointer; }
  .kpis { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; }
  .kpi { border: 1px solid #e2e4dc; border-radius: 10px; padding: 10px 12px; background: #f9f8f3; }
  .kpi-label { font-size: 11px; color: #495c52; } .kpi-value { font-size: 15px; font-weight: 700; margin: 2px 0; }
  .kpi-delta { font-size: 12px; font-weight: 600; } .arrow { color: #7e9187; font-weight: 400; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; margin-top: 6px; }
  th, td { padding: 6px 8px; border-bottom: 1px solid #eceee7; vertical-align: top; text-align: left; }
  th { font-size: 11px; color: #495c52; background: #f9f8f3; font-weight: 600; }
  .num { text-align: right; white-space: nowrap; } .center { text-align: center; }
  .better { color: #047857; } .worse { color: #be123c; } .neutral { color: #7e9187; }
  .muted { color: #7e9187; } .hint { font-size: 10.5px; color: #7e9187; margin-top: 2px; }
  .dot { display: inline-block; width: 9px; height: 9px; border-radius: 50%; margin-right: 6px; vertical-align: middle; }
  .tag { display: inline-block; font-size: 10px; border-radius: 4px; padding: 0 5px; margin-top: 2px; background: #fdecec; }
  .map { width: 100%; height: auto; border: 1px solid #e2e4dc; border-radius: 10px; background: #f9f8f3; }
  .map .st-label { font-size: 11px; fill: #18261f; font-weight: 600; paint-order: stroke; stroke: #f9f8f3; stroke-width: 3px; }
  .map .iv-num { font-size: 10px; fill: #0f172a; font-weight: 700; text-anchor: middle; }
  .map .scale line { stroke: #18261f; stroke-width: 2.5; }
  .map .scale text, .map .attribution { font-size: 10px; fill: #18261f; paint-order: stroke; stroke: #ffffff; stroke-width: 3px; }
  .map .attribution { text-anchor: end; }
  .bar-row { display: flex; align-items: center; gap: 10px; margin: 6px 0; font-size: 12px; }
  .bar-label { width: 44px; font-weight: 600; } .bar-total { width: 90px; text-align: right; color: #495c52; }
  .bar { flex: 1; display: flex; height: 14px; border-radius: 4px; overflow: hidden; background: #eceee7; }
  .legend { display: flex; gap: 14px; font-size: 11px; color: #495c52; margin: 4px 0 6px; }
  .sources { font-size: 11px; padding-left: 18px; } .sources a { color: #1d4ed8; }
  .desc { font-size: 11.5px; color: #495c52; font-style: italic; margin-top: 2px; max-width: 220px; }
  .formula { font-size: 12px; color: #495c52; background: #f9f8f3; border: 1px solid #e2e4dc; border-radius: 8px; padding: 10px 12px; }
  .stations td { font-size: 11.5px; }
  @media print {
    body { background: #fff; } main { padding: 0; max-width: none; }
    .print-btn { display: none; }
    h2 { break-after: avoid; } tr, .kpi, .map { break-inside: avoid; }
    a { color: inherit; text-decoration: none; }
    @page { size: A4; margin: 14mm; }
  }
`

export function buildWhatIfReportHtml({ generatedAt, referenceTs, rows, risk, summary, interventions, baseMap = null }) {
  const title = `OneHealth — Simulazione What-If (${fmtDate(generatedAt)})`

  return `<!DOCTYPE html>
<html lang="it">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(title)}</title>
<style>${STYLES}</style>
</head>
<body>
<main>
  <header>
    <div>
      <h1>One<span>Health</span> - Report simulazione What-If</h1>
      <div class="meta">
        Generato il ${esc(fmtDate(generatedAt))} - Dati delle stazioni del ${esc(fmtDate(referenceTs))} -
        ${summary.stationsTotal} stazioni attive (${summary.stationsRiskEligible} nel calcolo del rischio) -
        ${interventions.length} interventi
      </div>
    </div>
    <button class="print-btn" onclick="window.print()">Stampa / Salva PDF</button>
  </header>

  <h2>Sintesi</h2>
  ${buildSummary(summary)}

  <h2>Mappa</h2>
  ${buildMapSvg(rows, interventions, risk, baseMap)}
  <p class="hint">Numeri = interventi (cerchio pieno: effetto ~60% di quello al centro; tratteggiato: &lt; 15%).
  Pallini = stazioni, colorate per Health Risk Score dopo gli interventi (grigio: fuori dal calcolo del rischio).${
    baseMap ? '' : ' Sfondo cartografico non disponibile al momento dell’export (rete assente o tile non caricate).'
  }</p>

  <h2>Interventi proposti</h2>
  ${buildInterventions(interventions, rows)}

  <h2>Effetto sugli inquinanti (media della rete)</h2>
  ${buildPollutantMeans(summary)}

  <h2>Da cosa dipende il rischio (intera rete)</h2>
  ${buildRiskBreakdown(rows, risk)}

  <h2>Dettaglio per stazione</h2>
  ${buildStations(rows, risk)}

  <h2>Come viene calcolato l’effetto</h2>
  <p class="formula">${esc(EFFECT_FORMULA_TEXT)}</p>
</main>
</body>
</html>`
}

export async function downloadWhatIfReport(params) {
  const baseMap = await loadBaseMap(params.rows, params.interventions)
  const html = buildWhatIfReportHtml({ ...params, baseMap })
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const d = new Date(params.generatedAt)
  const pad = (n) => String(n).padStart(2, '0')
  const stamp = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`

  const a = document.createElement('a')
  a.href = url
  a.download = `onehealth-whatif-${stamp}.html`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
