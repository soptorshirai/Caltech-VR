// Lamps, bicycle racks, signs and crosswalks from OpenStreetMap, plus benches and
// shrubs, which are not mapped there and are placed by guessing.
import { boundsOf, distanceToEdges, distanceToSegment, insidePolygon, ringArea } from '../src/geometry.js'

const ROADS = /^(secondary|tertiary|residential|unclassified|service)$/
const round = (v) => Math.round(v * 100) / 100
/** Repeatable "random" number from 0 to 1. */
const chance = (seed) => {
  const v = Math.sin(seed * 91.7) * 43758.5453
  return v - Math.floor(v)
}
/** Turn that makes a thing built facing south (+z) face along [x, z]. */
const facing = ([x, z]) => round(Math.atan2(x, z))

export function placeStreet({ features, lines, paths, buildings, footprints, surfaces, water, trees, inArea }) {
  // Coarse 20 m lookup, so each test only sees what is close
  const cells = new Map()
  const file = (bounds, item) => {
    for (let i = Math.floor((bounds[0] - 4) / 20); i <= Math.floor((bounds[2] + 4) / 20); i++) {
      for (let j = Math.floor((bounds[1] - 4) / 20); j <= Math.floor((bounds[3] + 4) / 20); j++) {
        const key = `${i},${j}`
        if (!cells.has(key)) cells.set(key, [])
        cells.get(key).push(item)
      }
    }
  }
  const areaItem = (polygons, margin) => file(boundsOf(polygons.flatMap((p) => p[0])),
    (p, extra) => polygons.some((q) => insidePolygon(p, q) || distanceToEdges(p, q) < margin + extra))
  for (const f of footprints) areaItem(f.polygons, 0)
  for (const b of buildings) if (b.landmark) for (const part of b.parts) areaItem(part.polygons, 0.4)
  for (const s of [...water, ...surfaces.filter((q) => q.kind !== 'grass')]) areaItem(s.polygons, 0.3)
  for (const { points, width } of paths) {
    points.forEach((b, i) => {
      if (i) file(boundsOf([points[i - 1], b]).map((v, k) => v + (k < 2 ? -width : width)),
        (p, extra) => distanceToSegment(p, points[i - 1], b) < width / 2 + extra)
    })
  }
  for (const [x, z] of trees) file([x, z, x, z], (p, extra) => Math.hypot(p[0] - x, p[1] - z) < 0.6 + extra)
  const isFree = (p, extra) =>
    !(cells.get(`${Math.floor(p[0] / 20)},${Math.floor(p[1] / 20)}`) ?? []).some((hits) => hits(p, extra))
  const inBuilding = (p) => footprints.some((f) => f.polygons.some((q) => insidePolygon(p, q)))

  /** The closest stretch of a line to a point: { d, along, points, width }. */
  function closest(p, list) {
    let best = { d: Infinity }
    for (const l of list) {
      for (let i = 1; i < l.points.length; i++) {
        const [a, b] = [l.points[i - 1], l.points[i]]
        const d = distanceToSegment(p, a, b)
        const length = Math.hypot(b[0] - a[0], b[1] - a[1])
        if (d < best.d && length > 0.01) best = { d, along: [(b[0] - a[0]) / length, (b[1] - a[1]) / length], line: l }
      }
    }
    return best
  }
  const roads = lines.filter((l) => ROADS.test(l.kind))

  const street = { lamps: [], benches: [], racks: [], stops: [], signals: [], bollards: [], shrubs: [] }
  for (const { p, tags } of features) {
    if (!inArea(p, 3)) continue
    const at = p.map(round)
    if (tags.highway === 'street_lamp' && !inBuilding(p)) street.lamps.push(at)
    else if (tags.barrier === 'bollard') street.bollards.push(at)
    else if (tags.amenity === 'bicycle_parking' && !inBuilding(p)) {
      // Tree positions are the middle of a crown, so a trunk can land on a rack. Then the rack moves over.
      const u = closest(p, paths).along
      const row = (q) => [-1.3, 0, 1.3].map((s) => [q[0] - u[1] * s, q[1] + u[0] * s])
      const spot = [0, 1, -1, 2, -2, 3, -3].map((s) => [p[0] + u[0] * s, p[1] + u[1] * s])
        .find((q) => !inBuilding(q) && !trees.some(([x, z]) => row(q).some((r) => Math.hypot(x - r[0], z - r[1]) < 1.1)))
      if (spot) street.racks.push([...spot.map(round), facing(u)])
    } else if (tags.highway === 'stop' || tags.highway === 'traffic_signals') {
      // Mapped in the middle of the road. The sign stands on the driver's right, facing them.
      const { d, along, line } = closest(p, roads)
      if (d > 3) continue
      const ahead = tags.direction ?? tags['traffic_signals:direction']
      const [a, b] = [line.points[0], line.points.at(-1)]
      const nearEnd = Math.hypot(p[0] - b[0], p[1] - b[1]) < Math.hypot(p[0] - a[0], p[1] - a[1])
      const forward = ahead ? ahead === 'forward' : nearEnd
      const go = forward ? along : along.map((v) => -v)
      const off = line.width / 2 + 0.7
      const spot = [p[0] - go[1] * off, p[1] + go[0] * off].map(round)
      if (inBuilding(spot)) continue
      street[tags.highway === 'stop' ? 'stops' : 'signals'].push([...spot, facing(go.map((v) => -v))])
    }
  }

  const onCampus = (p) => buildings.some((b) => {
    if (!b.campus) return false
    const [x0, z0, x1, z1] = b.bounds
    return p[0] > x0 - 25 && p[0] < x1 + 25 && p[1] > z0 - 25 && p[1] < z1 + 25
  })
  const footprint = new Map(footprints.map((f) => [f.id, f]))
  for (const b of buildings) b.bounds = footprint.get(b.id).bounds

  // Benches beside campus footpaths, about one every 45 m
  for (const { kind, points, width, crossing } of paths) {
    if (kind !== 'footway' || crossing) continue
    let travelled = 0
    for (let i = 1; i < points.length; i++) {
      const [a, b] = [points[i - 1], points[i]]
      const length = Math.hypot(b[0] - a[0], b[1] - a[1])
      const u = [(b[0] - a[0]) / length, (b[1] - a[1]) / length]
      for (let s = 2; s < length - 2; s += 3) {
        const side = chance(a[0] + s) < 0.5 ? 1 : -1
        const n = [-u[1] * side, u[0] * side]
        const spot = [0, 1].map((k) => a[k] + u[k] * s + n[k] * (width / 2 + 0.75))
        if (travelled + s < 15 || !inArea(spot, 5)) continue
        if (street.benches.some((q) => Math.hypot(q[0] - spot[0], q[1] - spot[1]) < 45)) continue
        const ends = [-0.9, 0.9].map((k) => [spot[0] + u[0] * k, spot[1] + u[1] * k])
        if (![spot, ...ends].every((q) => isFree(q, 0.35)) || !onCampus(spot)) continue
        street.benches.push([...spot.map(round), facing(n.map((v) => -v))])
      }
      travelled += length
    }
  }

  // Shrubs in broken rows along the walls of campus buildings
  let seed = 0
  for (const b of buildings) {
    if (!b.campus || b.landmark || /^(roof|garage|parking|grandstand)$/.test(b.kind)) continue
    for (const [ring] of footprint.get(b.id).polygons) {
      const outward = ringArea(ring) > 0 ? 1 : -1
      ring.forEach((a, i) => {
        const c = ring[(i + 1) % ring.length]
        const length = Math.hypot(c[0] - a[0], c[1] - a[1])
        const u = [(c[0] - a[0]) / length, (c[1] - a[1]) / length]
        for (let s = 1; s < length - 0.8; s += 1.5) {
          seed++
          if (chance(Math.floor(seed / 6) + 0.5) < 0.35) continue // gaps between the rows
          const size = 0.45 + 0.3 * chance(seed)
          const p = [0, 1].map((k) => a[k] + u[k] * s + [u[1], -u[0]][k] * outward * 1.05)
          if (b.doors?.some((d) => Math.hypot(d.x - p[0], d.z - p[1]) < 2.8)) continue
          if (!inArea(p, 3) || !isFree(p, size * 0.8)) continue
          street.shrubs.push([...p.map((v) => Math.round(v * 10) / 10), round(size)])
        }
      })
    }
  }
  for (const b of buildings) delete b.bounds
  return street
}
