import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { createCopies, random } from './instances.js'
import { addLeaves, createLeafMaterial } from './leaves.js'
import { paint } from './paint.js'

const UPDATE_DISTANCE = 6 // look for nearby things again after moving this much
const METAL = '#3a4042'
const WOOD = '#8a6242'
const CONCRETE = '#b9b4a8'

const colored = (geometry, color) => {
  const c = new THREE.Color(color)
  return addLeaves(paint(geometry, () => c))
}
const box = (w, h, d, x, y, z, color) =>
  colored(new THREE.BoxGeometry(w, h, d).translate(x, y, z), color)
const pole = (r0, r1, y0, y1, color, sides = 6, x = 0, z = 0) =>
  colored(new THREE.CylinderGeometry(r1, r0, y1 - y0, sides, 1, true).translate(x, (y0 + y1) / 2, z), color)
/** A thin straight bar between two points. */
function bar(a, b, r, color) {
  const [p, q] = [new THREE.Vector3(...a), new THREE.Vector3(...b)]
  const g = new THREE.CylinderGeometry(r, r, p.distanceTo(q), 4, 1, true)
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0), q.clone().sub(p).normalize()))
  return colored(g.translate(...p.add(q).multiplyScalar(0.5).toArray()), color)
}

// Everything faces south (+z) and stands at height 0. Sizes are typical, not measured.
const lamp = () => mergeGeometries([
  pole(0.17, 0.12, -0.3, 0.45, METAL, 8), pole(0.065, 0.05, 0.45, 3.5, METAL),
  pole(0.06, 0.2, 3.5, 3.62, METAL, 8),
  colored(new THREE.SphereGeometry(0.24, 10, 7).translate(0, 3.84, 0), '#fff6df'),
  colored(new THREE.ConeGeometry(0.2, 0.14, 8).translate(0, 4.1, 0), METAL),
])

function bench() {
  const parts = []
  for (const z of [-0.13, 0.03, 0.19]) parts.push(box(1.7, 0.045, 0.13, 0, 0.45, z, WOOD))
  for (const [y, z] of [[0.63, -0.25], [0.8, -0.29]]) parts.push(box(1.7, 0.12, 0.04, 0, y, z, WOOD))
  for (const x of [-0.68, 0.68]) {
    parts.push(box(0.06, 0.6, 0.05, x, 0.13, 0.18, METAL), box(0.06, 1.05, 0.05, x, 0.36, -0.24, METAL),
      box(0.06, 0.05, 0.42, x, 0.4, -0.03, METAL))
  }
  return mergeGeometries(parts)
}

function bicycle(x, color) {
  const wheel = (z) => colored(new THREE.TorusGeometry(0.33, 0.022, 3, 12).rotateY(Math.PI / 2).translate(x, 0.35, z), '#26282a')
  const p = { rear: [x, 0.35, -0.52], front: [x, 0.35, 0.52], crank: [x, 0.32, -0.08], seat: [x, 0.84, -0.2], head: [x, 0.82, 0.36] }
  return [
    wheel(-0.52), wheel(0.52),
    bar(p.rear, p.crank, 0.016, color), bar(p.rear, p.seat, 0.016, color), bar(p.crank, p.seat, 0.02, color),
    bar(p.crank, p.head, 0.022, color), bar(p.seat, p.head, 0.02, color), bar(p.head, p.front, 0.018, color),
    bar(p.head, [x, 0.98, 0.33], 0.015, METAL), bar([x - 0.24, 0.99, 0.32], [x + 0.24, 0.99, 0.32], 0.014, METAL),
    box(0.11, 0.05, 0.25, x, 0.89, -0.22, '#1f2021'),
  ]
}

function rack() {
  const parts = []
  for (const x of [-1.2, -0.4, 0.4, 1.2]) {
    parts.push(bar([x, -0.2, -0.32], [x, 0.82, -0.32], 0.025, '#8f9599'), bar([x, -0.2, 0.32], [x, 0.82, 0.32], 0.025, '#8f9599'),
      bar([x, 0.82, -0.32], [x, 0.82, 0.32], 0.025, '#8f9599'))
  }
  return mergeGeometries([...parts, ...bicycle(-1.05, '#a8432f'), ...bicycle(-0.22, '#355f86'), ...bicycle(1.36, '#3d6b4c')])
}

// The word as small squares, one string per row
const STOP = [
  '.###.#####.###.####.',
  '#......#..#...##...#',
  '.###...#..#...#####.',
  '....#..#..#...##....',
  '####...#...###.#....',
]

function stopSign() {
  const letters = []
  STOP.forEach((row, j) => {
    for (const { index, 0: run } of row.matchAll(/#+/g)) {
      letters.push(colored(new THREE.PlaneGeometry(run.length * 0.026, 0.034)
        .translate((index + run.length / 2 - row.length / 2) * 0.026, 2.35 + (2 - j) * 0.034, 0.076), '#f1eee8'))
    }
  })

  const plate = (r, z, color) => colored(new THREE.CylinderGeometry(r, r, 0.02, 8)
    .rotateY(Math.PI / 8).rotateX(Math.PI / 2).translate(0, 2.35, z), color)
  return mergeGeometries([
    pole(0.035, 0.035, -0.3, 2.7, '#8f9599', 4), plate(0.4, 0.05, '#f1eee8'), plate(0.36, 0.062, '#b3231f'),
    ...letters,
  ])
}

function signal() {
  const parts = [pole(0.1, 0.07, -0.3, 3.4, METAL, 8), box(0.34, 1, 0.24, 0, 3.7, 0.12, '#2b2d2c')]
  for (const [y, color] of [[4, '#d8412f'], [3.7, '#5a4a1c'], [3.4, '#1d4a2c']]) {
    parts.push(colored(new THREE.CircleGeometry(0.11, 10).translate(0, y, 0.245), color))
  }
  return mergeGeometries(parts)
}

const bollard = () => mergeGeometries([pole(0.09, 0.09, -0.3, 0.9, CONCRETE, 8),
  colored(new THREE.SphereGeometry(0.09, 8, 3, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 0.9, 0), CONCRETE)])

function shrub() {
  const [low, high] = [new THREE.Color('#4d6b38'), new THREE.Color('#86a557')]
  const mixed = new THREE.Color()
  const g = new THREE.IcosahedronGeometry(1, 1)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const k = 0.84 + 0.3 * random(Math.round(p.getX(i) * 40) + Math.round(p.getY(i) * 40) * 9 + Math.round(p.getZ(i) * 40) * 17)
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k)
  }
  g.setAttribute('normal', new THREE.BufferAttribute(p.array.slice(), 3))
  g.normalizeNormals()
  g.translate(0, 0.55, 0)
  return addLeaves(paint(g, (y) => mixed.copy(low).lerp(high, THREE.MathUtils.smoothstep(y, -0.1, 1.5))), [0, 0.55, 0, 1], 0.5)
}

// How far away each kind is still drawn, in meters
const KINDS = {
  lamps: { build: lamp, reach: 170 }, benches: { build: bench, reach: 80 }, racks: { build: rack, reach: 80 },
  stops: { build: stopSign, reach: 140 }, signals: { build: signal, reach: 200 }, bollards: { build: bollard, reach: 70 },
  shrubs: { build: shrub, reach: 60 },
}

/** Lamps, benches, bicycles, signs and shrubs. Only those near you are drawn. */
export function createStreet({ street }, heightAt) {
  const group = new THREE.Group()
  const material = createLeafMaterial(THREE.DoubleSide)
  const up = new THREE.Vector3(0, 1, 0)

  const layers = Object.entries(KINDS).map(([kind, { build, reach }]) => {
    const items = street[kind].map(([x, z, extra = 0], i) => {
      const isShrub = kind === 'shrubs'
      const size = isShrub ? extra : 1
      const tall = isShrub ? size * (0.75 + 0.5 * random(i)) : 1
      const matrix = new THREE.Matrix4().compose(
        new THREE.Vector3(x, heightAt(x, z), z),
        new THREE.Quaternion().setFromAxisAngle(up, isShrub ? i * 2.4 : extra),
        new THREE.Vector3(size, tall, size))
      const tint = isShrub ? 0.8 + 0.4 * random(i + 0.3) : 1
      return { x, z, matrix: matrix.toArray(), color: [tint * (isShrub ? 0.9 + 0.25 * random(i + 0.6) : 1), tint, tint] }
    })
    const copies = createCopies(build(), material, items.length)
    copies.mesh.name = kind
    group.add(copies.mesh)
    return { items, reach, copies }
  })

  let foundAt = null
  return {
    group,
    update({ x, z }) {
      if (foundAt && Math.hypot(x - foundAt.x, z - foundAt.z) < UPDATE_DISTANCE) return
      foundAt = { x, z }
      for (const { items, reach, copies } of layers) {
        copies.show(items.filter((t) => Math.hypot(t.x - x, t.z - z) < reach))
      }
    },
  }
}
