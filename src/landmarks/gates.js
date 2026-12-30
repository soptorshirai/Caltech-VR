// Black iron gates at the ways into the House courtyards. They stand closed and
// swing open when you come near. That the courts are gated is known from Caltech's
// own notices; the exact places and the design are guesses.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { HOUSES } from './houses.js'
import { arcadeOpenings } from './shapes.js'

const avery = HOUSES.find((h) => h.name === 'avery-house')
const averyArches = avery.arcades[1]

const BLACK = '#1b1c1e'
const LEAF = { width: 1.3, height: 2.3 } // the shared shape, stretched a little to fit
const ARCH = { width: averyArches.open / 2, height: 1.45 + averyArches.open / 2 } // leaves with a curved top
const FENCE_HEIGHT = 2.1
const GAP = 0.13 // between bars
const OPEN_NEAR = 6 // meters
const JUMP_NEAR = 1.6 // someone teleported right into it: open at once
const SPEED = 2.2 // radians per second
const OPEN_ANGLE = THREE.MathUtils.degToRad(86)
const DRAW_DISTANCE = 250

/**
 * `a` and `b` are the two hinges as [x, z], `inward` is where the leaves swing to.
 * `top` and `spring` (where an arch starts to curve) are above the building's ground level.
 */
const GATES = [
  { building: 'fleming-house', a: [182.7, 108.35], b: [185.3, 108.35], inward: [0, 1], top: 3 },
  { building: 'dabney-house', a: [167.15, 154.9], b: [167.15, 157.5], inward: [1, 0], top: 4.3 },
  { building: 'ricketts-house', a: [240.7, 108.95], b: [243.5, 108.95], inward: [0, 1], top: 3.2 },
  { building: 'blacker-house', a: [272.85, 150.4], b: [272.85, 153.2], inward: [-1, 0], top: 3.4 },
  { building: 'avery-house', a: [198.05, -315.6], b: [198.05, -312.8], inward: [-1, 0], top: 3 },
  ...arcadeOpenings(averyArches).map(([s, e]) => ({
    building: 'avery-house', a: [s, averyArches.line + 0.22], b: [e, averyArches.line + 0.22], inward: [0, -1],
    spring: averyArches.spring, top: averyArches.spring + (e - s) / 2,
  })),
  // These stand in the fences below
  { a: [161, 30.3], b: [161, 32.9], inward: [1, 0] },
  { a: [207.45, 82.4], b: [210.05, 82.4], inward: [0, -1] },
  { a: [257.4, 65.75], b: [257.4, 68.35], inward: [-1, 0] },
]

/** Railings that close the wide gaps between the North Houses. */
const FENCES = [
  [[161, 25.4], [161, 30.3]], [[161, 32.9], [161, 37.8]], // Page
  [[195.8, 82.4], [207.45, 82.4]], [[210.05, 82.4], [217.7, 82.4]], // Page to Lloyd
  [[253.3, 70], [257.4, 70]], [[257.4, 70], [257.4, 68.35]], // Lloyd to Venerable
  [[257.4, 65.75], [257.4, 61]], [[257.4, 61], [261.7, 61]],
  [[144.6, -277], [145.6, -277]], [[173.2, -277], [173.8, -277]], // at both ends of Avery's arches
]

/** Outlines that nobody can walk through. */
export const FENCE_OUTLINES = FENCES.map(([[x0, z0], [x1, z1]]) => {
  const [w, e, n, s] = [Math.min(x0, x1) - 0.05, Math.max(x0, x1) + 0.05, Math.min(z0, z1) - 0.05, Math.max(z0, z1) + 0.05]
  return [[[w, n], [e, n], [e, s], [w, s]]]
})

const box = (x0, x1, y0, y1, depth) =>
  new THREE.BoxGeometry(x1 - x0, y1 - y0, depth).translate((x0 + x1) / 2, (y0 + y1) / 2, 0)

/** Upright bars between x0 and x1. `topAt` gives the height each one reaches. */
function bars(x0, x1, y0, topAt) {
  const count = Math.round((x1 - x0) / GAP)
  const list = []
  for (let i = 1; i < count; i++) {
    const x = x0 + ((x1 - x0) * i) / count
    const height = topAt(x) - y0
    if (height < 0.05) continue
    list.push(new THREE.CylinderGeometry(0.014, 0.014, height, 4, 1, true).translate(x, y0 + height / 2, 0))
  }
  return list
}

/** Like createLeaf, but the top follows a quarter circle, so two make a round arch. */
function createArchLeaf() {
  const { width: w, height: h } = ARCH
  const [x0, x1] = [0.02, w - 0.01]
  const r = w - 0.03
  const side = h - w
  const topAt = (x) => side + Math.sqrt(Math.max(0, r ** 2 - (w - x) ** 2))
  const rim = []
  const steps = 7
  for (let i = 0; i < steps; i++) {
    const a = ((i + 0.5) / steps) * (Math.PI / 2)
    const length = (r * Math.PI) / 2 / steps + 0.02
    rim.push(new THREE.BoxGeometry(length, 0.05, 0.05).rotateZ(Math.PI / 2 - a)
      .translate(w - Math.cos(a) * r, side + Math.sin(a) * r, 0))
  }
  return mergeGeometries([
    ...rim, box(x0, x0 + 0.05, 0.05, side, 0.05), box(x1 - 0.05, x1, 0.05, topAt(x1), 0.05),
    box(x0, x1, 0.05, 0.11, 0.04), box(x0, x1, 0.98, 1.03, 0.04),
    box(x1 - 0.12, x1 - 0.03, 0.92, 1.09, 0.06), // lock
    ...bars(x0, x1, 0.1, topAt),
  ])
}

/** One gate leaf, hinged at x = 0. */
function createLeaf() {
  const { width: w, height: h } = LEAF
  const [x0, x1] = [0.02, w - 0.01]
  return mergeGeometries([
    box(x0, x0 + 0.05, 0.05, h, 0.05), box(x1 - 0.05, x1, 0.05, h, 0.05),
    box(x0, x1, 0.05, 0.11, 0.04), box(x0, x1, 0.98, 1.03, 0.04), box(x0, x1, h - 0.06, h, 0.04),
    box(x1 - 0.12, x1 - 0.03, 0.92, 1.09, 0.06), // lock
    ...bars(x0, x1, 0.1, () => h - 0.05),
  ])
}

export function createGates(campus, heightAt) {
  const fixed = []
  /** Moves parts drawn along x, starting at `a`, to their place, following the slope of the ground. */
  const place = (parts, a, b, y0, y1 = y0) => {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1])
    const g = mergeGeometries(parts)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + y0 + ((y1 - y0) * p.getX(i)) / length)
    fixed.push(g.rotateY(Math.atan2(a[1] - b[1], b[0] - a[0])).translate(a[0], 0, a[1]))
  }

  for (const [a, b] of FENCES) {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1])
    const count = Math.ceil(length / 2.5)
    const at = (i) => [0, 1].map((k) => a[k] + ((b[k] - a[k]) * i) / count)
    const w = length / count
    for (let i = 0; i < count; i++) {
      const [p, q] = [at(i), at(i + 1)]
      place([
        box(-0.035, 0.035, -0.3, FENCE_HEIGHT + 0.08, 0.07), box(w - 0.035, w + 0.035, -0.3, FENCE_HEIGHT + 0.08, 0.07),
        box(0, w, 0.12, 0.16, 0.035), box(0, w, FENCE_HEIGHT - 0.2, FENCE_HEIGHT - 0.16, 0.035),
        ...bars(0, w, 0.05, () => FENCE_HEIGHT),
      ], p, q, heightAt(...p), heightAt(...q))
    }
  }

  const gates = GATES.map(({ building, a, b, inward, top, spring }) => {
    const width = Math.hypot(b[0] - a[0], b[1] - a[1])
    const ground = Math.max(heightAt(...a), heightAt(...b))
    let height = LEAF.height
    if (spring !== undefined) {
      height = campus.buildings.find((o) => o.landmark === building).base + top - ground
    } else if (building) {
      // A frame against the walls, and fixed bars from the gate up to the ceiling
      const base = campus.buildings.find((o) => o.landmark === building).base - ground
      height = Math.min(height, base + top - 0.06)
      place([
        box(0, 0.05, -0.4, height + 0.05, 0.08), box(width - 0.05, width, -0.4, height + 0.05, 0.08),
        box(0, width, height + 0.01, height + 0.07, 0.07),
        ...bars(0, width, height + 0.05, () => base + top),
      ], a, b, ground)
    } else {
      place([-0.05, width - 0.05].map((x) => box(x, x + 0.1, -0.4, height + 0.15, 0.1)), a, b, ground)
    }
    return { a, b, inward, width, height, ground, arched: spring !== undefined, x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, angle: 0 }
  })

  const material = new THREE.MeshLambertMaterial({ color: BLACK })
  const createLeaves = (geometry, list, size) => {
    const mesh = new THREE.InstancedMesh(geometry, material, list.length * 2)
    mesh.name = 'gate-leaves'
    mesh.frustumCulled = false // the gates are spread over the campus
    list.forEach((gate, i) => Object.assign(gate, { mesh, slot: i * 2, size }))
    return mesh
  }
  const leaves = [
    createLeaves(createLeaf(), gates.filter((g) => !g.arched), LEAF),
    createLeaves(createArchLeaf(), gates.filter((g) => g.arched), ARCH),
  ]
  const matrix = new THREE.Matrix4()
  const setLeaves = (gate) => {
    const { a, b, inward, width, height, ground, angle, mesh, slot, size } = gate
    ;[[a, b], [b, a]].forEach(([hinge, other], i) => {
      const [dx, dz] = [0, 1].map((k) =>
        ((other[k] - hinge[k]) / width) * Math.cos(angle) + inward[k] * Math.sin(angle))
      matrix.makeRotationY(Math.atan2(-dz, dx))
        .scale(new THREE.Vector3(width / 2 / size.width, height / size.height, 1))
        .setPosition(hinge[0], ground, hinge[1])
      mesh.setMatrixAt(slot + i, matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
  }
  gates.forEach(setLeaves)

  const railings = new THREE.Mesh(mergeGeometries(fixed), material)
  railings.name = 'gate-railings'
  const group = new THREE.Group().add(railings, ...leaves)
  let last = 0
  return {
    group,
    gates,
    /** `time` is in seconds. */
    update({ x, z }, time) {
      const step = SPEED * Math.min(0.1, Math.max(0, time - last))
      last = time
      let nearest = Infinity
      gates.forEach((gate) => {
        const distance = Math.hypot(gate.x - x, gate.z - z)
        nearest = Math.min(nearest, distance)
        const goal = distance < OPEN_NEAR ? OPEN_ANGLE : 0
        if (gate.angle === goal) return
        gate.angle = distance < JUMP_NEAR ? goal : gate.angle + THREE.MathUtils.clamp(goal - gate.angle, -step, step)
        setLeaves(gate)
      })
      group.visible = nearest < DRAW_DISTANCE
    },
  }
}
