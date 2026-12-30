import * as THREE from 'three'
import { createKit } from './kit.js'

const AREA = [-9, 29, 70, 104] // west, east, north, south
const ROCK = ['#a8a297', '#b7b1a5', '#97928a', '#c0baad']
const RIM = '#b3a995'
const SHELL = '#3f4230'
// Ends of each footbridge, from OpenStreetMap
const BRIDGES = [[[-1.3, 86], [-1.1, 91.6]], [[13.7, 92.6], [12.9, 90.5]]]
// Estimate: water has to pass under the bridges, but the map leaves it out
const STREAMS = [
  [[-3.8, 87.9], [-1.2, 88.6], [1.5, 88]],
  [[11.2, 94.6], [13.3, 91.6], [16, 89.8], [19.2, 87.6]],
]

function distanceToLine([x, z], [ax, az], [bx, bz]) {
  const [dx, dz] = [bx - ax, bz - az]
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)))
  return Math.hypot(x - ax - t * dx, z - az - t * dz)
}

function addTurtle(kit, x, y, z, angle, size) {
  const at = (g) => g.scale(size, size, size).rotateY(-angle).translate(x, y, z)
  kit.add(at(new THREE.SphereGeometry(1, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.15, 0.09, 0.115)), SHELL)
  kit.add(at(new THREE.IcosahedronGeometry(0.035, 0).translate(0.18, 0.045, 0)), '#6b6b3d')
}

/** A narrow stream laid on the ground, through a list of [x, z] points. */
function addStream(kit, points, heightAt) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)))
  const count = Math.ceil(curve.getLength() * 2)
  const edges = curve.getSpacedPoints(count).map((p, i) => {
    const t = curve.getTangentAt(i / count)
    return [-0.6, 0.6].map((s) => {
      const [x, z] = [p.x - t.z * s, p.z + t.x * s]
      return [x, heightAt(x, z) + 0.05, z]
    })
  })
  kit.faces(edges.slice(1).map((e, i) => [edges[i][0], edges[i][1], e[1], e[0]]), '#5b8aa3')
  for (let i = 1; i < count; i += 3) {
    for (const [side, [x, y, z]] of edges[i].entries()) {
      if (BRIDGES.some(([p, q]) => distanceToLine([x, z], p, q) < 1.9)) continue
      kit.blob(x, y, z, 0.3 + ((i + side) % 3) * 0.08, 0.2, 0.3, ROCK[(i + side) % 4], 0)
    }
  }
}

function addBridge(kit, [a, b], heightAt) {
  const run = Math.hypot(b[0] - a[0], b[1] - a[1])
  const length = run + 1
  const angle = Math.atan2(b[0] - a[0], b[1] - a[1])
  const [x, z] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  const [ya, yb] = [heightAt(...a), heightAt(...b)]
  const tilt = Math.atan2(ya - yb, run)
  // High enough that the ground never shows through the deck
  let rise = 0
  for (let t = -0.2; t <= 1.2; t += 0.1) {
    for (const s of [-1.2, 0, 1.2]) {
      const px = a[0] + (b[0] - a[0]) * t + Math.cos(angle) * s
      const pz = a[1] + (b[1] - a[1]) * t - Math.sin(angle) * s
      rise = Math.max(rise, heightAt(px, pz) - (ya + (yb - ya) * t))
    }
  }
  const slab = (w, h, dx, top, color) => kit.add(new THREE.BoxGeometry(w, h, length)
    .translate(dx, top - h / 2, 0).rotateX(tilt).rotateY(angle).translate(x, (ya + yb) / 2 + rise, z), color)
  slab(2.6, 0.3, 0, 0.08, '#c5beb0')
  for (const side of [-1.35, 1.35]) slab(0.22, 0.4, side, 0.2, RIM)
}

/** Boulders, reeds and turtles around the ponds of the Throop garden. Their places are invented. */
export function createTurtlePond({ water, paths }, heightAt) {
  const kit = createKit()
  const [x0, x1, z0, z1] = AREA
  const inside = ([x, z]) => x > x0 && x < x1 && z > z0 && z < z1
  const nearby = paths.filter((p) => p.points.some(inside))
  const clear = (p, gap) => nearby.every(({ points, width }) =>
    points.every((q, i) => !i || distanceToLine(p, points[i - 1], q) > width / 2 + gap))

  const rings = water.flatMap((w) => w.polygons.map(([outer]) => outer)).filter((ring) => ring.every(inside))
  let n = 0
  for (const ring of rings) {
    const cx = ring.reduce((sum, p) => sum + p[0], 0) / ring.length
    const cz = ring.reduce((sum, p) => sum + p[1], 0) / ring.length
    const big = ring.length > 14
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length]
      const length = Math.hypot(b[0] - a[0], b[1] - a[1])
      for (let s = 0; s < length; s += 0.75) {
        n++
        const t = s / length
        const [x, z] = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
        const y = heightAt(x, z)
        // Low rounded curb, kept off the paths and bridges
        if (!clear([x, z], 0.45)) continue
        kit.blob(x, y, z, 0.62, 0.16, 0.62, RIM)
        const out = Math.hypot(x - cx, z - cz) || 1
        const [ox, oz] = [(x - cx) / out, (z - cz) / out]
        if (n % 3 === 0) {
          const r = 0.25 + ((n * 37) % 50) / 100
          const p = [x + ox * r * 0.6, z + oz * r * 0.6]
          if (clear(p, r)) kit.blob(p[0], y + r * 0.25, p[1], r * 1.2, r * 0.8, r, ROCK[n % 4])
        } else if (n % 7 === 0) {
          addTurtle(kit, x, y + 0.15, z, Math.atan2(-oz, -ox) + (n % 5) * 0.3, 1 + (n % 3) * 0.2)
        }
        if (n % 8 === 0) {
          const p = [x + ox * 1.7, z + oz * 1.7]
          if (clear(p, 1)) kit.blob(p[0], heightAt(...p) + 0.35, p[1], 0.9, 0.7, 0.9, n % 16 ? '#4b6b31' : '#5f7f3d')
        }
      }
    })
    if (!big) continue
    // A rock and a clump of reeds in the water
    const y = heightAt(cx, cz)
    kit.blob(cx - 1.2, y + 0.05, cz + 0.6, 0.8, 0.35, 0.5, ROCK[1])
    addTurtle(kit, cx - 1.2, y + 0.38, cz + 0.6, 1, 1.2)
    for (let i = 0; i < 34; i++) {
      const [a, r] = [i * 2.4, Math.sqrt(i / 34) * 0.7]
      const h = 1.3 + ((i * 29) % 10) / 10
      kit.add(new THREE.ConeGeometry(0.035, h, 3).rotateZ(Math.cos(a) * -0.18).rotateX(Math.sin(a) * 0.18)
        .translate(cx + 0.7 + Math.cos(a) * r, y + h / 2, cz - 0.4 + Math.sin(a) * r), i % 4 ? '#6d8f3c' : '#a08a4e')
    }
  }
  for (const stream of STREAMS) addStream(kit, stream, heightAt)
  for (const bridge of BRIDGES) addBridge(kit, bridge, heightAt)
  return kit.build('turtle-pond')
}
