// Builds the campus files the app loads from OpenStreetMap and USGS data.
//   npm run data              use downloads in data-cache/ when present
//   npm run data -- --refresh download everything again
import fs from 'node:fs/promises'
import path from 'node:path'
import polygonClipping from 'polygon-clipping'
import { LANDMARK_PLANS } from '../src/landmarks/plans.js'
import { placeDoors } from './doors.mjs'
import { loadElevation, loadEntrances, loadFeatures, loadOsm, readLidar } from './sources.mjs'
import { pitchedRoof } from './roofs.mjs'
import { placeStreet } from './street.mjs'
import { createCanopy } from './trees.mjs'
import {
  boundsOf, cleanRing, corridor, distanceToEdges, distanceToSegment, insidePolygon, quantile, ringArea,
} from '../src/geometry.js'

const ROOT = path.resolve(import.meta.dirname, '..')
const OUT = path.join(ROOT, 'public/data')

const ORIGIN = { lat: 34.1377, lon: -118.1253 }
// Meters from the origin. Covers the campus outline plus about 70 m around it.
const AREA = { minX: -440, maxX: 440, minZ: -520, maxZ: 660 }
const TERRAIN_STEP = 4

// Used only where OpenStreetMap has no better information. All are estimates.
const PATH_WIDTHS = {
  secondary: 14, tertiary: 11, residential: 9, unclassified: 8, service: 4.5,
  pedestrian: 5, cycleway: 3, footway: 2.4, path: 1.8, steps: 2.4,
}
const FLOOR_HEIGHT = 3.8
const DEFAULT_HEIGHTS = { house: 5, garage: 3, roof: 3.5, apartments: 7.5 }
const DEFAULT_HEIGHT = 6
const PASSAGE_WIDTH = 3
const PASSAGE_HEIGHT = 3
const NO_WINDOWS = /parking|auditorium|grandstand/i // by name or building type
const MIN_COVERAGE = 0.6 // share of a footprint that lidar must confirm as roof

// ---- Coordinates: a flat plane touching the Earth at the origin (WGS84) ----
const phi = (ORIGIN.lat * Math.PI) / 180
const E2 = 0.00669437999014
const w = Math.sqrt(1 - E2 * Math.sin(phi) ** 2)
const M_PER_LON = ((6378137 / w) * Math.cos(phi) * Math.PI) / 180
const M_PER_LAT = (((6378137 * (1 - E2)) / w ** 3) * Math.PI) / 180
const toLocal = (lon, lat) => [(lon - ORIGIN.lon) * M_PER_LON, (ORIGIN.lat - lat) * M_PER_LAT]
const toLonLat = (x, z) => [ORIGIN.lon + x / M_PER_LON, ORIGIN.lat - z / M_PER_LAT]

const [west, north] = toLonLat(AREA.minX, AREA.minZ)
const [east, south] = toLonLat(AREA.maxX, AREA.maxZ)
const box = { south, west, north, east }

if (process.argv.includes('--refresh')) {
  await fs.rm(path.join(ROOT, 'data-cache'), { recursive: true, force: true })
}

const [osm, elevation, entrances, features] = await Promise.all([
  loadOsm(box), loadElevation(box), loadEntrances(box), loadFeatures(box),
])
const datum = elevation(ORIGIN.lon, ORIGIN.lat) // height 0 in the app
const ground = (x, z) => elevation(...toLonLat(x, z)) - datum

// ---- OpenStreetMap ----
const nodes = new Map()
const ways = new Map()
for (const e of osm.elements) {
  if (e.type === 'node') nodes.set(e.id, toLocal(e.lon, e.lat))
  if (e.type === 'way') ways.set(e.id, e)
}
const wayPoints = (way) => way.nodes.map((id) => nodes.get(id)).filter(Boolean)
const isClosed = (way) => way.nodes.length > 3 && way.nodes[0] === way.nodes.at(-1)

/** Joins the ways of a multipolygon into closed rings of node ids. */
function joinWays(list) {
  const rings = []
  const open = list.map((w) => [...w.nodes])
  while (open.length) {
    const ring = open.pop()
    while (ring[0] !== ring.at(-1)) {
      const next = open.findIndex((n) => n[0] === ring.at(-1) || n.at(-1) === ring.at(-1))
      if (next < 0) break
      const [part] = open.splice(next, 1)
      if (part[0] !== ring.at(-1)) part.reverse()
      ring.push(...part.slice(1))
    }
    if (ring.length > 3 && ring[0] === ring.at(-1)) rings.push(ring.map((id) => nodes.get(id)))
  }
  return rings
}

// Every tagged area, as { id, tags, polygons }
const areas = []
const usedByRelation = new Set()
for (const e of osm.elements) {
  if (e.type !== 'relation' || !e.tags) continue
  const pick = (role) =>
    e.members.filter((m) => m.type === 'way' && (m.role || 'outer') === role && ways.has(m.ref))
      .map((m) => ways.get(m.ref))
  const outers = joinWays(pick('outer'))
  const inners = joinWays(pick('inner'))
  if (!outers.length) continue
  if (e.tags.building) for (const m of e.members) if (m.role !== 'inner') usedByRelation.add(m.ref)
  const polygons = outers.map((outer) => [
    outer, ...inners.filter((inner) => insidePolygon(inner[0], [outer])),
  ])
  areas.push({ id: `relation/${e.id}`, tags: e.tags, polygons })
}
for (const way of ways.values()) {
  if (!way.tags || !isClosed(way) || usedByRelation.has(way.id)) continue
  areas.push({ id: `way/${way.id}`, tags: way.tags, polygons: [[wayPoints(way)]] })
}

const inArea = ([x, z], margin = 0) =>
  x > AREA.minX + margin && x < AREA.maxX - margin && z > AREA.minZ + margin && z < AREA.maxZ - margin
const isUnderground = (t) =>
  t.location === 'underground' || t.parking === 'underground' || (t.building && Number(t.layer) < 0)
const cleanPolygon = (polygon) => polygon.map(cleanRing).filter((r) => r.length > 2)
const cleanAll = (polygons) =>
  polygons.map(cleanPolygon).filter((p) => p.length && Math.abs(ringArea(p[0])) > 0.5)

// ---- Paths ----
const lines = [...ways.values()].filter(
  (way) => PATH_WIDTHS[way.tags?.highway] && way.tags.area !== 'yes',
)
const paths = []
const passages = [] // covered ways that run under or through buildings
const bridges = []
for (const way of lines) {
  const t = way.tags
  const points = wayPoints(way)
  if (points.length < 2) continue
  const layer = Number(t.layer ?? 0)
  const covered = (t.covered && t.covered !== 'no') || (t.tunnel && t.tunnel !== 'no')
  if ((covered || layer < 0) && t.covered !== 'no') passages.push(points)
  if (t.bridge && t.bridge !== 'no') bridges.push(points)
  const width = parseFloat(t.width) || PATH_WIDTHS[t.highway]
  paths.push({
    kind: t.highway, width, points: points.map((p) => p.map((v) => +v.toFixed(2))),
    crossing: t.footway === 'crossing' ? (t.crossing === 'unmarked' ? 'unmarked' : 'marked') : undefined,
    // Two-way through roads usually have one
    centerLine: (/^(secondary|tertiary)$/.test(t.highway) && t.oneway !== 'yes') || undefined,
  })
}

// ---- Buildings ----
const footprints = areas
  .filter((a) => a.tags.building && a.tags.building !== 'no' && !isUnderground(a.tags))
  .map((a) => ({ ...a, polygons: cleanAll(a.polygons) }))
  .filter((a) => a.polygons.length)
  .map((a) => ({ ...a, bounds: boundsOf(a.polygons.flatMap((p) => p[0])) }))
  .filter(({ bounds: [x0, z0, x1, z1] }) => inArea([x0, z0], 1) && inArea([x1, z1], 1))

// Lidar points are sorted into 1 m cells inside each footprint. Keeping the
// lowest hit that is clearly above ground looks through overhanging trees.
const CELL = 1
const grid = new Map() // coarse 16 m lookup from position to nearby footprints
const gridKey = (x, z) => `${Math.floor(x / 16)},${Math.floor(z / 16)}`
for (const b of footprints) {
  b.cells = new Map()
  for (let x = Math.floor(b.bounds[0] / 16); x <= Math.floor(b.bounds[2] / 16); x++) {
    for (let z = Math.floor(b.bounds[1] / 16); z <= Math.floor(b.bounds[3] / 16); z++) {
      const key = `${x},${z}`
      if (!grid.has(key)) grid.set(key, [])
      grid.get(key).push(b)
    }
  }
}
const canopy = createCanopy(AREA)
await readLidar(box, (lon, lat, elev, classification, echo, echoes) => {
  if (classification === 7 || classification === 18) return // noise
  const p = toLocal(lon, lat)
  if (echo === 1 && classification !== 2) canopy.add(...p, elev - datum - ground(...p), echoes)
  for (const b of grid.get(gridKey(...p)) ?? []) {
    const [x0, z0, x1, z1] = b.bounds
    if (p[0] < x0 || p[0] > x1 || p[1] < z0 || p[1] > z1) continue
    const polygon = b.polygons.find((q) => insidePolygon(p, q))
    if (!polygon || distanceToEdges(p, polygon) < 0.8) continue
    const key = `${Math.floor(p[0] / CELL)},${Math.floor(p[1] / CELL)}`
    const y = elev - datum
    const cell = b.cells.get(key) ?? { roof: Infinity }
    if (classification !== 2 && y - ground(...p) > 2) cell.roof = Math.min(cell.roof, y)
    b.cells.set(key, cell)
  }
})

function measure(b) {
  const roofs = [...b.cells.values()].map((c) => c.roof).filter(Number.isFinite)
    .sort((p, q) => p - q)
  if (roofs.length < 8) return null
  return {
    coverage: roofs.length / b.cells.size,
    low: quantile(roofs, 0.1), mid: quantile(roofs, 0.5), high: quantile(roofs, 0.9),
  }
}

const buildings = []
const cutPassages = []
for (const b of footprints) {
  const t = b.tags
  const around = b.polygons.flatMap((p) => p[0]).map((p) => ground(...p)).sort((p, q) => p - q)
  const base = quantile(around, 0.5)
  const levels = parseFloat(t['building:levels'])
  const tagged = parseFloat(t.height)
  const lidar = measure(b)

  let height
  let source
  if (tagged > 0) [height, source] = [tagged, 'osm-height']
  else if (lidar && lidar.coverage >= MIN_COVERAGE) [height, source] = [lidar.mid - base, 'lidar']
  else if (levels > 0) [height, source] = [levels * FLOOR_HEIGHT, 'guess-floors']
  else [height, source] = [DEFAULT_HEIGHTS[t.building] ?? DEFAULT_HEIGHT, 'guess-default']

  const top = base + height
  const bottom = around[0] - 1 // reach below the lowest corner, so no gaps show

  let parts
  const crossing = passages.filter((line) =>
    line.some((p, i) => {
      if (!i) return false
      const n = Math.ceil(Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1]))
      for (let k = 0; k <= n; k++) {
        const s = k / (n || 1)
        const q = [line[i - 1][0] + (p[0] - line[i - 1][0]) * s, line[i - 1][1] + (p[1] - line[i - 1][1]) * s]
        if (b.polygons.some((poly) => insidePolygon(q, poly))) return true
      }
      return false
    }),
  )
  if (t.building === 'roof') {
    parts = [{ y0: Math.max(top - 0.5, base + 2.2), y1: top, polygons: b.polygons }]
  } else if (crossing.length) {
    const tunnels = crossing.flatMap((line) => corridor(line, PASSAGE_WIDTH, 1.5))
    const lower = cleanAll(polygonClipping.difference(b.polygons, ...tunnels))
    const floor = Math.max(...crossing.flat()
      .filter((p) => b.polygons.some((q) => insidePolygon(p, q) || distanceToEdges(p, q) < 3))
      .map((p) => ground(...p)), base)
    const ceiling = floor + PASSAGE_HEIGHT
    parts = top > ceiling + 0.4
      ? [
          { y0: bottom, y1: ceiling, polygons: lower },
          { y0: ceiling, y1: top, polygons: b.polygons, overhang: true },
        ]
      : [{ y0: bottom, y1: top, polygons: lower }]
    cutPassages.push(t.name ?? b.id)
  } else {
    parts = [{ y0: bottom, y1: top, polygons: b.polygons }]
  }
  const plan = LANDMARK_PLANS[b.id]
  if (plan) {
    height = plan.height
    parts = plan.solids(base)
  }
  const roof = !plan && source === 'lidar' && b.polygons.length === 1 && t.building !== 'roof'
    ? pitchedRoof(b.cells, b.polygons[0], base) : null
  if (roof && roof.eave > parts.at(-1).y0 + 0.5) parts.at(-1).y1 = roof.eave
  parts = parts.map((p) => ({ ...p, y0: +p.y0.toFixed(2), y1: +p.y1.toFixed(2) }))

  buildings.push({
    id: b.id, landmark: plan?.landmark, name: t.name, kind: t.building, height: +height.toFixed(1), source, parts,
    base: +base.toFixed(2),
    floors: Math.max(1, Math.round(levels || height / FLOOR_HEIGHT)),
    windows: !NO_WINDOWS.test(`${t.name} ${t.building}`),
    roof: roof && roof.eave > parts.at(-1).y0 + 0.5 ? { points: roof.points, faces: roof.faces } : undefined,
    report: { shape: t['roof:shape'], lidar, levels, base, address: t['addr:housenumber'] && `${t['addr:housenumber']} ${t['addr:street'] ?? ''}`.trim() },
  })
}

// ---- Water, lawns and other ground areas ----
const surfaces = []
const water = []
for (const a of areas) {
  const t = a.tags
  if (t.building || isUnderground(t)) continue
  let kind = null
  if (t.natural === 'water' || t.leisure === 'swimming_pool' || t.amenity === 'fountain') kind = 'water'
  else if (['grass', 'village_green'].includes(t.landuse) || ['garden', 'park'].includes(t.leisure)) kind = 'grass'
  else if (['pitch', 'track', 'playground'].includes(t.leisure)) kind = t.sport === 'tennis' || t.sport === 'basketball' || t.leisure === 'track' ? 'court' : 'pitch'
  else if (t.amenity === 'parking') kind = 'parking'
  else if (t.highway && t.area === 'yes') kind = 'paved'
  if (!kind) continue
  let polygons = a.polygons
  if (kind === 'water') {
    const decks = bridges.flatMap((line) => corridor(line, 2.4, 0.5))
    if (decks.length) polygons = polygonClipping.difference(polygons, ...decks)
  }
  polygons = cleanAll(polygons).filter((p) => p[0].some((q) => inArea(q)))
  if (polygons.length) (kind === 'water' ? water : surfaces).push({ kind, polygons })
}

for (const { paved } of Object.values(LANDMARK_PLANS)) {
  // Each one is a ring, or a list of rings when it has holes
  for (const p of paved) surfaces.push({ kind: 'paved', polygons: [Array.isArray(p[0][0]) ? p : [p]] })
}

const outline = areas.find((a) => a.tags.amenity === 'university')
if (!outline) throw new Error('The campus outline is missing from the OpenStreetMap data')
for (const b of buildings) {
  const [x0, z0, x1, z1] = boundsOf(b.parts[0].polygons.flatMap((p) => p[0]))
  b.campus = outline.polygons.some((p) => insidePolygon([(x0 + x1) / 2, (z0 + z1) / 2], p))
}

// ---- Trees ----
// One square meter lookups, so each test is instant.
const gridCols = AREA.maxX - AREA.minX
const gridRows = AREA.maxZ - AREA.minZ
const roofMask = new Uint8Array(gridCols * gridRows)
const noTrunk = new Uint8Array(gridCols * gridRows)
function mark(mask, [x0, z0, x1, z1], margin, test) {
  for (let r = Math.floor(z0 - margin - AREA.minZ); r <= z1 + margin - AREA.minZ; r++) {
    for (let c = Math.floor(x0 - margin - AREA.minX); c <= x1 + margin - AREA.minX; c++) {
      if (r < 0 || c < 0 || r >= gridRows || c >= gridCols) continue
      if (test([AREA.minX + c + 0.5, AREA.minZ + r + 0.5])) mask[r * gridCols + c] = 1
    }
  }
}
const touches = (polygons, margin) => (p) =>
  polygons.some((q) => insidePolygon(p, q) || distanceToEdges(p, q) < margin)
for (const b of footprints) {
  mark(roofMask, b.bounds, 1, touches(b.polygons, 1))
  mark(noTrunk, b.bounds, 1, touches(b.polygons, 1))
}
for (const a of [...water, ...surfaces.filter((q) => ['pitch', 'court', 'paved'].includes(q.kind))]) {
  mark(noTrunk, boundsOf(a.polygons.flatMap((p) => p[0])), 1, touches(a.polygons, 0.7))
}
for (const { points, width } of paths) {
  for (let i = 1; i < points.length; i++) {
    const segment = [points[i - 1], points[i]]
    mark(noTrunk, boundsOf(segment), width, (p) => distanceToSegment(p, ...segment) < width / 2 + 0.7)
  }
}
for (const { noTrees } of Object.values(LANDMARK_PLANS)) {
  for (const ring of noTrees) mark(roofMask, boundsOf(ring), 0, (p) => insidePolygon(p, [ring]))
}
const lookup = (mask) => (x, z) =>
  mask[Math.floor(z - AREA.minZ) * gridCols + Math.floor(x - AREA.minX)] === 1
const isRoof = lookup(roofMask)
const isKeptClear = lookup(noTrunk)
const trees = canopy.findTrees(isRoof, (x, z) => inArea([x, z], 4) && !isKeptClear(x, z))
  .map((t) => [t.x, t.z, t.height, t.radius].map((v) => Math.round(v * 10) / 10))

// ---- Doors ----
const doorSources = placeDoors({
  buildings, footprints, trees, ground, inArea,
  entrances: entrances.map((p) => toLocal(...p)),
  lines: lines.map((way) => ({ kind: way.tags.highway, nodes: way.nodes.filter((id) => nodes.has(id)), points: wayPoints(way) }))
    .filter((l) => l.points.length > 1),
})

// ---- Street furniture ----
const street = placeStreet({
  features: features.map((e) => ({ p: toLocal(e.lon, e.lat), tags: e.tags })),
  lines: paths, paths, buildings, footprints, surfaces, water, trees, inArea,
})

// ---- Terrain ----
const cols = (AREA.maxX - AREA.minX) / TERRAIN_STEP + 1
const rows = (AREA.maxZ - AREA.minZ) / TERRAIN_STEP + 1
const terrain = new Int16Array(cols * rows) // centimeters
for (let r = 0; r < rows; r++) {
  for (let c = 0; c < cols; c++) {
    const h = ground(AREA.minX + c * TERRAIN_STEP, AREA.minZ + r * TERRAIN_STEP)
    terrain[r * cols + c] = Math.round(h * 100)
  }
}

// ---- Write the files ----
const visiblePaths = paths.filter((p) => p.points.some((q) => inArea(q)))
const campus = {
  about: {
    attribution: '© OpenStreetMap contributors',
    license: 'ODbL 1.0, https://www.openstreetmap.org/copyright',
    elevation: 'USGS 3DEP 1-meter DEM and lidar, CA_LosAngeles_B23 (public domain)',
    osmDate: osm.osm3s.timestamp_osm_base,
  },
  origin: { ...ORIGIN, elevation: +datum.toFixed(2) },
  area: AREA,
  terrain: { file: 'terrain.bin', step: TERRAIN_STEP, cols, rows, unit: 0.01 },
  buildings: buildings.map(({ report, ...b }) => b),
  water, surfaces, paths: visiblePaths,
  trees, // [x, z, height, crown radius]
  street, // lists of [x, z, turn], and shrubs as [x, z, size]
}
await fs.mkdir(OUT, { recursive: true })
await fs.writeFile(path.join(OUT, 'campus.json'), JSON.stringify(campus))
await fs.writeFile(path.join(OUT, 'terrain.bin'), new Uint8Array(terrain.buffer))

// ---- Height report ----
const label = (b) => b.name ?? (b.report.address ? `Unnamed, ${b.report.address}` : `Unnamed ${b.kind === 'yes' ? 'building' : b.kind}`)
const row = (b) => {
  const link = `[${b.id}](https://www.openstreetmap.org/${b.id})`
  const l = b.report.lidar
  const seen = l ? `${Math.round(l.coverage * 100)}%` : 'none'
  return `| ${label(b)} | ${b.height} m | ${b.campus ? 'campus' : 'nearby'} | ${b.report.levels || ''} | ${seen} | ${link} |`
}
const sorted = [...buildings].sort((a, b) => b.campus - a.campus || label(a).localeCompare(label(b)))
const guesses = sorted.filter((b) => b.source.startsWith('guess'))
const measured = sorted.filter((b) => !b.source.startsWith('guess'))
const mixed = measured.filter((b) => b.report.lidar && b.report.lidar.high - b.report.lidar.low > 5)
const odd = measured.filter((b) => {
  const perFloor = b.height / b.report.levels
  return perFloor < 2.6 || perFloor > 6.5
})
const head = '| Building | Height used | Where | Floors in OSM | Roof seen by lidar | OSM |\n|---|---|---|---|---|---|\n'
await fs.writeFile(path.join(ROOT, 'HEIGHTS.md'), `# Building heights

Generated by \`npm run data\`. Don't edit by hand.

- ${measured.length} of ${buildings.length} heights were measured from USGS lidar.
- ${guesses.length} are guesses, listed first.
- ${buildings.filter((b) => b.roof).length} roofs are pitched, because lidar shows them sloping. The rest are flat at the
  building's middle (median) roof height, so towers on a wider base and domes are simplified.

## Guesses

Lidar didn't show a solid roof over at least ${MIN_COVERAGE * 100}% of the footprint, usually because the
building is newer than the survey, very small, or not a solid roof.
With a floor count: floors x ${FLOOR_HEIGHT} m. Otherwise a default for the building type.

${head}${guesses.map(row).join('\n')}

## Measured, but worth checking

The height doesn't fit the number of floors in OpenStreetMap.

${head}${odd.map(row).join('\n')}

## Roofs with several levels

These differ by more than 5 m between their low and high parts, but are drawn at one height.

| Building | Drawn at | Low part | High part | Where |
|---|---|---|---|---|
${mixed.map((b) => `| ${label(b)} | ${b.height} m | ${(b.report.lidar.low - b.report.base).toFixed(1)} m | ${(b.report.lidar.high - b.report.base).toFixed(1)} m | ${b.campus ? 'campus' : 'nearby'} |`).join('\n')}

## All measured heights

${head}${measured.map(row).join('\n')}
`)

// ---- Door report ----
const SOURCES = { mapped: 'marked in OpenStreetMap', path: 'a path ends here', guess: 'guess' }
const side = (d) => ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'][
  (Math.round(Math.atan2(d.nx, -d.nz) / (Math.PI / 4)) + 8) % 8]
const doorRows = sorted.filter((b) => b.campus && b.name && b.doors).flatMap((b) =>
  b.doors.map((d) => `| ${b.name} | ${side(d)} | ${SOURCES[d.source]} | ${d.x}, ${d.z} |`))
await fs.writeFile(path.join(ROOT, 'DOORS.md'), `# Doors

Generated by \`npm run data\`. Don't edit by hand.

- ${doorSources.mapped} doors are marked in OpenStreetMap.
- ${doorSources.path} are where a mapped path ends at a wall, so there is probably a door.
- ${doorSources.guess} are guesses: a wall near a path. Every door's style is a guess.
- Detailed landmarks aren't listed. Their doors are in \`src/landmarks/\`.

## Named campus buildings

| Building | Side | Why there | Position (x, z) |
|---|---|---|---|
${doorRows.join('\n')}
`)

const size = async (f) => `${Math.round((await fs.stat(path.join(OUT, f))).size / 1024)} KB`
console.log(`Buildings: ${buildings.length} (${buildings.filter((b) => b.campus).length} on campus), ${guesses.length} guessed heights`)
console.log(`Openings cut for covered paths: ${cutPassages.join(', ')}`)
const pitched = buildings.filter((b) => b.roof)
const tagged = buildings.filter((b) => b.report.shape)
const agree = tagged.filter((b) => (b.report.shape === 'flat') === !b.roof)
console.log(`Pitched roofs: ${pitched.length}. Matches ${agree.length} of ${tagged.length} roof shapes tagged in OpenStreetMap`)
console.log('Doors:', doorSources)
console.log(`Trees: ${trees.length}`)
console.log('Street:', Object.fromEntries(Object.entries(street).map(([k, v]) => [k, v.length])))
console.log(`Paths: ${visiblePaths.length}, water: ${water.length}, other areas: ${surfaces.length}`)
console.log(`campus.json ${await size('campus.json')}, terrain.bin ${await size('terrain.bin')}`)
