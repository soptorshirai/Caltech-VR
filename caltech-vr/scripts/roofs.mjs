// Decides from lidar whether a roof is pitched, and builds its shape.
import { createRequire } from 'node:module'
import { distanceToEdges, quantile, ringArea } from '../src/geometry.js'

const SLOPE_MIN = 0.15 // rise over run between neighboring 1 m cells
const SLOPE_MAX = 1.3 // steeper than this is a step or a wall, not a slope
const PITCHED_SHARE = 0.5
const MAX_RISE = 7

// This library only supports browsers, so it gets a stand-in while it loads.
globalThis.self = globalThis.window = globalThis
const { SkeletonBuilder } = createRequire(import.meta.url)('straight-skeleton')
await SkeletonBuilder.init()
delete globalThis.self
delete globalThis.window

const median = (values) => quantile([...values].sort((a, b) => a - b), 0.5)

/** Share of the roof that slopes, and how steeply. `cells` maps "x,z" to { roof }. */
export function measureSlope(cells) {
  const slopes = []
  let total = 0
  for (const [key, { roof }] of cells) {
    const [x, z] = key.split(',').map(Number)
    const right = cells.get(`${x + 1},${z}`)?.roof
    const below = cells.get(`${x},${z + 1}`)?.roof
    if (![roof, right, below].every(Number.isFinite)) continue
    total++
    const slope = Math.hypot(right - roof, below - roof)
    if (slope > SLOPE_MIN && slope < SLOPE_MAX) slopes.push(slope)
  }
  if (total < 6) return { share: 0, slope: 0 }
  return { share: slopes.length / total, slope: slopes.length ? median(slopes) : 0 }
}

/**
 * A roof rising evenly from every wall. Its height at any point is the distance
 * to the nearest wall times the slope. Returns null if the roof isn't pitched.
 */
export function pitchedRoof(cells, polygon, base) {
  const { share, slope } = measureSlope(cells)
  if (share < PITCHED_SHARE) return null
  const rise = Math.min(0.8, Math.max(0.25, slope))

  const eaves = []
  for (const [key, { roof }] of cells) {
    if (!Number.isFinite(roof)) continue
    const [x, z] = key.split(',').map(Number)
    eaves.push(roof - rise * distanceToEdges([x + 0.5, z + 0.5], polygon))
  }
  const eave = Math.max(base + 2.2, median(eaves))

  const rings = polygon.map((ring, i) => {
    const wanted = ringArea(ring) > 0 === (i === 0) ? ring : [...ring].reverse()
    return [...wanted, wanted[0]]
  })
  let skeleton = null
  try {
    skeleton = SkeletonBuilder.buildFromPolygon(rings)
  } catch {
    // Some outlines are too irregular. Those keep a flat roof.
  }
  if (!skeleton) return null
  if (Math.max(...skeleton.vertices.map((v) => v[2])) * rise > MAX_RISE) return null
  const round = (v) => Math.round(v * 100) / 100
  return {
    eave: round(eave),
    points: skeleton.vertices.map(([x, z, t]) => [round(x), round(eave + t * rise), round(z)]),
    faces: skeleton.polygons,
  }
}
