// Decides where doors go. OpenStreetMap marks only a few, so most come from
// paths that end at a wall, and the rest are guesses.
import { bayCount, DOOR_SIZES } from '../src/doors.js'
import { boundsOf, distanceToEdges, distanceToSegment, insidePolygon, ringArea } from '../src/geometry.js'

const NO_DOORS = /^(roof|garages?|carport|shed|grandstand|greenhouse|parking|service)$/
const WALKS = /^(footway|path|steps|pedestrian|cycleway)$/
const MAPPED_REACH = 2.5 // meters from a mapped entrance to its wall
const PATH_REACH = 3 // meters from the end of a path to the wall it leads to
const APART = 6 // meters between doors of one building
const CLEAR = 1.6 // free space needed in front of a door

export function placeDoors({ buildings, footprints, entrances, lines, trees, ground, inArea }) {
  const outlines = new Map(footprints.map((f) => [f.id, f]))
  const near = (p, margin) => footprints.filter(({ bounds: [x0, z0, x1, z1] }) =>
    p[0] > x0 - margin && p[0] < x1 + margin && p[1] > z0 - margin && p[1] < z1 + margin)
  const isFree = (p, margin) => !near(p, margin).some((f) =>
    f.polygons.some((q) => insidePolygon(p, q) || distanceToEdges(p, q) < margin))

  const areaOf = (f) => f.polygons.reduce((sum, p) => sum + Math.abs(ringArea(p[0])), 0)
  const styleOf = (b, area) => {
    if (b.kind === 'dormitory') return 'wood'
    return b.campus && area > 300 && b.kind !== 'house' ? 'glass' : 'house'
  }

  /** Every place on the building's walls where a door fits. */
  function spots(b, style) {
    const outline = outlines.get(b.id).polygons
    const list = []
    for (const [ring] of b.parts[0].polygons) {
      ring.forEach((a, i) => {
        const c = ring[(i + 1) % ring.length]
        const length = Math.hypot(c[0] - a[0], c[1] - a[1])
        if (length < DOOR_SIZES[style].width + 0.4) return
        const [ux, uz] = [(c[0] - a[0]) / length, (c[1] - a[1]) / length]
        const middle = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2]
        if (Math.min(...outline.map((q) => distanceToEdges(middle, q))) > 0.1) return // side of a passage
        let n = [uz, -ux]
        if (insidePolygon([middle[0] + n[0] * 0.1, middle[1] + n[1] * 0.1], [ring])) n = [-n[0], -n[1]]
        // In the middle of a window bay, so the door replaces a window cleanly
        const bays = Math.max(1, bayCount(length))
        const bay = length / bays
        for (let k = 0; k < bays; k++) {
          const s = bay * (k + 0.5)
          const p = [a[0] + ux * s, a[1] + uz * s]
          const front = (d) => [p[0] + n[0] * d, p[1] + n[1] * d]
          if (!insidePolygon(front(-0.3), [ring])) continue // a sliver left over from cutting a passage
          if (!inArea(front(CLEAR), 3)) continue
          if (!isFree(front(0.5), 0) || !isFree(front(CLEAR), 0.4)) continue
          if (trees.some(([x, z]) => Math.hypot(x - front(1.2)[0], z - front(1.2)[1]) < 1.2)) continue
          if (b.parts.at(-1).y1 - ground(...front(0.6)) < DOOR_SIZES[style].height + 0.3) continue
          list.push({ p, n, bay, length, end: Math.abs(k + 0.5 - bays / 2) / bays })
        }
      })
    }
    return list
  }

  const walks = lines.filter((l) => WALKS.test(l.kind))
  const uses = new Map()
  for (const l of lines) for (const id of l.nodes) uses.set(id, (uses.get(id) ?? 0) + 1)
  // Where a path stops, and doesn't simply join another one
  const ends = walks.flatMap((l) => [0, l.nodes.length - 1]
    .filter((i) => uses.get(l.nodes[i]) === 1).map((i) => l.points[i])).filter((p) => inArea(p))

  const report = { mapped: 0, path: 0, guess: 0 }
  for (const b of buildings) {
    const outline = outlines.get(b.id)
    const area = areaOf(outline)
    if (b.landmark || NO_DOORS.test(b.kind) || /parking structure/i.test(b.name) || area < 25) continue
    let style = styleOf(b, area)
    let free = spots(b, style)
    if (!free.length) {
      style = 'house' // smaller, so it may still fit
      free = spots(b, style)
    }
    const doors = []
    const add = (spot, source) => {
      if (!spot || doors.some((d) => Math.hypot(d.x - spot.p[0], d.z - spot.p[1]) < APART)) return
      doors.push({
        x: +spot.p[0].toFixed(2), z: +spot.p[1].toFixed(2),
        nx: +spot.n[0].toFixed(4), nz: +spot.n[1].toFixed(4),
        bay: +spot.bay.toFixed(2), style, source,
      })
      report[source]++
    }
    const closest = (q) => free.reduce((best, s) => {
      const d = Math.hypot(s.p[0] - q[0], s.p[1] - q[1])
      return d < (best?.d ?? Infinity) ? { ...s, d } : best
    }, null)
    const reaches = (q, reach) => outline.polygons.some((g) => distanceToEdges(q, g) < reach)

    for (const q of entrances) if (reaches(q, MAPPED_REACH)) add(closest(q), 'mapped')
    for (const q of ends) {
      if (!reaches(q, PATH_REACH)) continue
      const spot = closest(q)
      if (spot && spot.d < PATH_REACH + 2.5) add(spot, 'path')
    }

    // Guess: near a path, toward the middle of a long wall
    const perimeter = outline.polygons[0][0].reduce((sum, p, i, r) =>
      sum + Math.hypot(p[0] - r[(i + 1) % r.length][0], p[1] - r[(i + 1) % r.length][1]), 0)
    const wanted = style === 'house' || perimeter < 110 ? 1 : 2
    if (doors.length >= wanted) { b.doors = doors; continue }
    const reachable = lines.filter((l) => {
      const [x0, z0, x1, z1] = boundsOf(l.points)
      const [bx0, bz0, bx1, bz1] = outline.bounds
      return x1 > bx0 - 60 && x0 < bx1 + 60 && z1 > bz0 - 60 && z0 < bz1 + 60
    })
    for (const s of free) {
      let distance = 60
      for (const { points } of reachable) {
        for (let i = 1; i < points.length; i++) {
          distance = Math.min(distance, distanceToSegment(s.p, points[i - 1], points[i]))
        }
      }
      s.score = distance - Math.min(s.length, 30) * 0.3 + s.end * 12
    }
    free.sort((p, q) => p.score - q.score)
    for (const s of free) {
      if (doors.length >= wanted) break
      if (doors.every((d) => d.nx * s.n[0] + d.nz * s.n[1] < 0.5)) add(s, 'guess')
    }
    if (doors.length) b.doors = doors
  }
  return report
}
