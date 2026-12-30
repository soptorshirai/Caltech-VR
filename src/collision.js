import { boundsOf, distanceToEdges, insidePolygon } from './geometry.js'

const CELL = 16 // meters. Only shapes near a point are ever checked.
const BODY_RADIUS = 0.3
const TRUNK_CLEARANCE = 0.45
const HEAD_ROOM = 2 // anything lower than this above the ground blocks the way
const TRACE_STEP = 0.2

/** Answers "can I stand here?" and "what does this line hit?" from the map shapes. */
export function createCollision({ area, buildings, water, trees, street, barriers }, heightAt) {
  const cells = new Map()
  const key = (x, z) => `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`

  function add(polygon, y0, y1, building) {
    const [x0, z0, x1, z1] = boundsOf(polygon[0])
    const shape = { polygon, x0, z0, x1, z1, y0, y1, building }
    for (let x = Math.floor((x0 - 1) / CELL); x <= Math.floor((x1 + 1) / CELL); x++) {
      for (let z = Math.floor((z0 - 1) / CELL); z <= Math.floor((z1 + 1) / CELL); z++) {
        const k = `${x},${z}`
        if (!cells.has(k)) cells.set(k, [])
        cells.get(k).push(shape)
      }
    }
  }
  for (const b of buildings) {
    for (const part of b.parts) for (const p of part.polygons) add(p, part.y0, part.y1, b)
  }
  for (const w of water) for (const p of w.polygons) add(p, -Infinity, -Infinity, null)

  // Block feet but not the pointer: you can see through railings and over low walls
  for (const p of barriers) add(p, -Infinity, -Infinity, null)

  const trunks = new Map()
  // Benches and racks are long, so they count as a few posts in a row
  const row = (list, reach) => list.flatMap(([x, z, turn]) =>
    reach.map((s) => [x + Math.cos(turn) * s, z - Math.sin(turn) * s]))
  const posts = [
    ...trees, ...street.lamps, ...street.stops, ...street.signals, ...street.bollards,
    ...row(street.benches, [-0.6, 0, 0.6]), ...row(street.racks, [-1.2, -0.4, 0.4, 1.2]),
  ]
  for (const [x, z] of posts) {
    const k = key(x, z)
    if (!trunks.has(k)) trunks.set(k, [])
    trunks.get(k).push([x, z])
  }
  function hitsTrunk(x, z) {
    // Also looks in the next cell, for trunks just across its edge
    const c = TRUNK_CLEARANCE
    const keys = new Set([key(x - c, z - c), key(x + c, z - c), key(x - c, z + c), key(x + c, z + c)])
    return [...keys].some((k) => trunks.get(k)?.some((t) => Math.hypot(t[0] - x, t[1] - z) < c))
  }

  const near = (s, x, z, margin) =>
    x > s.x0 - margin && x < s.x1 + margin && z > s.z0 - margin && z < s.z1 + margin

  function isWalkable(x, z) {
    const edge = 2
    if (x < area.minX + edge || x > area.maxX - edge) return false
    if (z < area.minZ + edge || z > area.maxZ - edge) return false
    if (hitsTrunk(x, z)) return false
    const ground = heightAt(x, z)
    const p = [x, z]
    return !(cells.get(key(x, z)) ?? []).some(
      (s) =>
        s.y0 < ground + HEAD_ROOM &&
        near(s, x, z, BODY_RADIUS) &&
        (insidePolygon(p, s.polygon) || distanceToEdges(p, s.polygon) < BODY_RADIUS),
    )
  }

  /** First thing between two points: the ground, a building, or null. */
  function trace(from, to) {
    const dx = to.x - from.x
    const dy = to.y - from.y
    const dz = to.z - from.z
    const steps = Math.ceil(Math.hypot(dx, dy, dz) / TRACE_STEP)
    for (let i = 1; i <= steps; i++) {
      const t = i / steps
      const x = from.x + dx * t
      const y = from.y + dy * t
      const z = from.z + dz * t
      for (const s of cells.get(key(x, z)) ?? []) {
        if (s.building && y > s.y0 && y < s.y1 && near(s, x, z, 0) && insidePolygon([x, z], s.polygon)) {
          return { x, y, z, ground: false, building: s.building }
        }
      }
      const ground = heightAt(x, z)
      if (y <= ground) return { x, y: ground, z, ground: true, building: null }
    }
    return null
  }

  return { isWalkable, trace }
}
