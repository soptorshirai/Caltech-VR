import * as THREE from 'three'
import { createKit, createLettering, fromStart } from './kit.js'
import { KERCKHOFF } from './plans.js'

const WALL = '#e9dcc1'
const CARVED = '#cbbb96'
const BEAM = '#3b2a21'
const FLOOR_TILE = '#8a4a3a'
const GREEN = ['#44692c', '#587d38']

/** Walk between two walls: arches on the south side, dark beams, red tile floor. */
function addArcade(kit, plan, z0, z1, roofY, ground, vines) {
  const { from, to, count } = plan
  kit.face([from, z1], [to, z1]).arcade({ ...fromStart(plan), y0: -1, y1: roofY + 0.45, color: WALL })
  kit.box(from, to, roofY - 0.1, roofY, z0, z1 - 0.6, WALL)
  const step = (to - from) / count
  for (let i = 0; i < count * 2; i++) {
    const x = from + step * (i / 2 + 0.25)
    kit.box(x - 0.1, x + 0.1, roofY - 0.4, roofY - 0.1, z0, z1 - 0.6, BEAM)
  }
  for (let i = 0; i <= count; i++) {
    const x = from + step * i
    const [a, b] = [Math.max(from, x - (step - plan.open) / 2), Math.min(to, x + (step - plan.open) / 2)]
    kit.box(a - 0.06, b + 0.06, plan.spring - 0.2, plan.spring, z1 - 0.66, z1 + 0.06, CARVED)
    if (!vines || i % 5 > 1) continue
    for (const [y, r] of [[0.6, 0.35], [2, 0.5], [3.4, 0.8], [4.5, 1.3]]) {
      kit.blob(x + Math.sin(i * 3 + y) * 0.2, y, z1 + 0.15, r, 0.95, 0.35, GREEN[(i + Math.round(y)) & 1])
    }
  }
  kit.floor(from, to, z0, z1, ground, FLOOR_TILE)
}

/** Carved end wall. `x` is the wall, `dir` -1 when it faces west. */
function addEndFront(kit, x, z0, z1, dir, top) {
  const face = dir < 0 ? kit.face([x, z0], [x, z1]) : kit.face([x, z1], [x, z0])
  const mid = face.length / 2
  face.panel(mid, 10.3, face.length, 0.3, CARVED, 0.14)
  // Band of top-floor windows: three, four, three
  face.panel(mid, 11.9, face.length - 3, 2.6, CARVED, 0.05).panel(mid, 13.3, face.length - 2.4, 0.25, CARVED, 0.18)
  for (const [center, count] of [[mid - 5.1, 3], [mid, 4], [mid + 5.1, 3]]) {
    face.windows({ from: center - count * 0.55, to: center + count * 0.55, count, ys: [11.9], w: 0.7, h: 1.9, bars: false })
  }
  for (const side of [-5.1, 5.1]) {
    face.panel(mid + side, 7.2, 2.4, 3.4, CARVED).panel(mid + side, 9.1, 1.4, 0.7, CARVED, 0.09)
    face.window(mid + side, 7.2, 1.4, 2.2)
  }
  if (dir > 0) return top
  for (const side of [-1.7, 1.7]) face.panel(mid + side, 7, 0.8, 6.4, CARVED, 0.09)
  face.window(mid, 7.4, 1.7, 2.9).panel(mid, 9.4, 2.4, 0.9, CARVED, 0.12)
  const z = (z0 + z1) / 2
  kit.box(x - 0.9, x, 5.5, 5.75, z - 1.8, z + 1.8, CARVED)
  for (let i = 0; i <= 12; i++) kit.box(x - 0.88, x - 0.84, 5.75, 6.6, z - 1.76 + i * 0.29, z - 1.72 + i * 0.29, '#2c2a28')
  kit.box(x - 0.9, x - 0.82, 6.6, 6.66, z - 1.8, z + 1.8, '#2c2a28')
  face.panel(mid, 1.6, 3, 3.6, CARVED, 0.05)
  const door = new THREE.Shape().moveTo(-1, -0.4).lineTo(1, -0.4).lineTo(1, 2)
  door.absarc(0, 2, 1, 0, Math.PI, false)
  face.place(new THREE.ShapeGeometry(door, 6).translate(mid, 0, 0.1), '#2a211b')
  for (const s of [-1, 1]) kit.box(x - 0.45, x - 0.1, 2.8, 3.7, z + s * 2.1 - 0.17, z + s * 2.1 + 0.17, '#35302a')
  return top
}

function addDome(kit, ground) {
  const { x, z, half: h } = KERCKHOFF.dome
  const arch = { from: 0, to: h * 2, count: 1, open: 4, spring: 2, y0: -1, y1: 5.5, depth: 1.6, color: WALL }
  kit.face([x - h, z + h], [x + h, z + h]).arcade(arch)
  kit.face([x + h, z - h], [x - h, z - h]).arcade(arch)
  kit.face([x - h, z - h], [x - h, z + h]).arcade(arch)
  kit.face([x + h, z + h], [x + h, z - h]).arcade(arch)
  kit.box(x - h + 0.1, x + h - 0.1, 5.2, 5.6, z - h + 0.1, z + h - 0.1, WALL)
  for (const side of [-1, 1]) {
    // Curved crests over each arch
    const crest = (axis) => {
      const half = new THREE.Shape().moveTo(-1.3, 0).absarc(0, 0, 1.3, Math.PI, 0, true)
      const g = new THREE.ExtrudeGeometry(half, { depth: 0.35, bevelEnabled: false, curveSegments: 8 })
        .scale(1, 0.75, 1).translate(0, 5.5, side * (h - 0.2) - 0.175)
      return axis === 'x' ? g.rotateY(Math.PI / 2).translate(x, 0, z) : g.translate(x, 0, z)
    }
    kit.add(crest('x'), CARVED).add(crest('z'), CARVED)
  }
  kit.add(new THREE.CylinderGeometry(3.05, 3.05, 0.35, 24).translate(x, 5.75, z), CARVED)
  kit.add(new THREE.SphereGeometry(2.95, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2)
    .scale(1, 0.62, 1).translate(x, 5.9, z), '#4fa79d')
  kit.floor(x - h, x + h, z - h, z + h, ground, FLOOR_TILE)
}

export function createKerckhoff({ base }, heightAt) {
  const kit = createKit()
  const ground = (x, z) => heightAt(x, z) - base
  const { south, link } = KERCKHOFF
  const roofs = (x0, x1, z0, z1, y) => kit.box(x0 - 0.12, x1 + 0.12, y - 0.25, y, z0 - 0.12, z1 + 0.12, CARVED)

  kit.box(-212, -109.6, -2, 14, 56.2, 73.7, WALL)
  roofs(-212, -109.6, 56.2, 73.7, 14.2)
  kit.box(-142, -129, -2, 15.2, 48.1, 56.2, WALL)
  kit.box(-109.6, -104.6, -2, 15.7, 60.2, 73.7, WALL).box(-109.6, -104.6, 3.3, 15.7, 56.2, 60.2, WALL)
  roofs(-109.6, -104.6, 56.2, 73.7, 15.9)
  for (const [x0, x1, z0, z1] of [[-209, -204, 57.6, 61.6], [-178, -160, 60, 68], [-128, -118, 60, 68]]) {
    kit.box(x0, x1, 14, 14.8, z0, z1, '#cfc6b2')
  }

  addEndFront(kit, -212, 56.2, 73.7, -1)
  addEndFront(kit, -104.6, 56.2, 73.7, 1)
  const front = kit.face([-212, 73.7], [-109.6, 73.7])
  front.windows({ from: 1, to: 101.4, count: 28, ys: [7, 11.8], w: 1.1, h: 1.8 })
  front.windows({ from: 1, to: 101.4, count: 28, ys: [1.9], w: 1.7, h: 1.7, skip: [5, 14, 23] })
  // Doors into the arcade and at the back. Their exact place is a guess.
  for (const i of [5, 14, 23]) {
    const s = 1 + (100.4 / 28) * (i + 0.5)
    front.door(s, ground(s - 212, 74.3), 'wood', { step: false })
  }
  front.panel(51.2, 9.8, 102.4, 0.25, CARVED)
  for (let i = 1; i < 10; i++) front.panel(1 + (100.4 / 28) * i * 2.8, 10.3, 0.8, 1.4, CARVED, 0.12)
  kit.face([-142, 56.2], [-212, 56.2]).windows({ from: 1, to: 69, count: 18, ys: [6.8, 11.6], w: 1.2, h: 1.9 })
    .windows({ from: 1, to: 69, count: 18, ys: [1.9], w: 1.2, h: 1.9, skip: [9] })
    .door(1 + (68 / 18) * 9.5, ground(-178.9, 55.6), 'glass')
  kit.face([-109.6, 56.2], [-129, 56.2]).windows({ from: 0.5, to: 19, count: 5, ys: [1.9, 6.8, 11.6], w: 1.2, h: 1.9 })
  kit.face([-129, 48.1], [-142, 48.1]).windows({ count: 3, ys: [1.9, 6.8, 11.6], w: 1.3, h: 1.9 })

  addArcade(kit, south, 73.7, 78.7, 4.7, ground, true)
  addArcade(kit, link, 57, 61.7, 5.2, ground, false)
  addDome(kit, ground)

  const group = new THREE.Group()
  group.position.y = base
  group.add(kit.build('kerckhoff'), createLettering('LABORATORIES OF THE BIOLOGICAL SCIENCES', {
    x: -212.16, y: 4.6, z: 64.95, angle: -Math.PI / 2, height: 0.42, color: '#7c6b4d',
  }))
  return group
}
