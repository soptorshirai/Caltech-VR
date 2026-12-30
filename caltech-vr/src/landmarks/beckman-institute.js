import * as THREE from 'three'
import { createKit, createLettering, fromStart } from './kit.js'
import { INSTITUTE } from './plans.js'

const WALL = '#eee1c9'
const TRIM = '#c3bd9f'
const TILE = '#8f5b45'
const COPING = '#cfc8ba'

/** Scallop shell over the middle window. */
function addShell(face, x, y, radius) {
  const ribs = 9
  for (let i = 0; i < ribs; i++) {
    const a = (i / ribs) * Math.PI
    const b = ((i + 1) / ribs) * Math.PI
    const mid = (a + b) / 2
    const shape = new THREE.Shape([
      new THREE.Vector2(Math.cos(a) * 0.55, Math.sin(a) * 0.55),
      new THREE.Vector2(Math.cos(a) * radius * 0.93, Math.sin(a) * radius * 0.93),
      new THREE.Vector2(Math.cos(mid) * radius, Math.sin(mid) * radius),
      new THREE.Vector2(Math.cos(b) * radius * 0.93, Math.sin(b) * radius * 0.93),
      new THREE.Vector2(Math.cos(b) * 0.55, Math.sin(b) * 0.55),
    ])
    face.place(new THREE.ShapeGeometry(shape).translate(x, y, 0.36), i % 2 ? '#c4bd9d' : '#e6dfc4')
  }
}

/** The long outer face of a wing: arches in the middle, plainer ends. */
function addFront(kit, a, b, vines) {
  const face = kit.face(a, b)
  const { from, to } = INSTITUTE.arches
  // Positions along the wall, which runs north to south on one side and back on the other
  const flip = a[1] > b[1]
  const s = (z) => (flip ? a[1] - z : z - a[1])
  const [m0, m1] = [Math.min(s(from), s(to)), Math.max(s(from), s(to))]
  const mid = (m0 + m1) / 2

  face.panel(mid, 4.4, m1 - m0, 0.35, TRIM)
  for (const y of [6.3, 9.3]) {
    face.windows({ from: m0 + 0.8, to: mid - 2.2, count: 4, ys: [y], w: 1.15, h: 1.7 })
    face.windows({ from: mid + 2.2, to: m1 - 0.8, count: 4, ys: [y], w: 1.15, h: 1.7 })
    face.windows({ from: mid - 1.8, to: mid + 1.8, count: 3, ys: [y], w: 0.9, h: 1.7 })
  }
  face.panel(mid, 11.75, m1 - m0, 1.5, '#e3d8bd').panel(mid, 12.7, m1 - m0, 0.4, TRIM, 0.2)
  addShell(face, mid, 10.6, 2.1)
  face.windows({ from: m0 + 0.6, to: mid - 2.4, count: 4, ys: [14.3], w: 1.8, h: 1.5, bars: false })
  face.windows({ from: mid + 2.4, to: m1 - 0.6, count: 4, ys: [14.3], w: 1.8, h: 1.5, bars: false })
  face.window(mid, 14.3, 4, 1.5)

  for (const [e0, e1, inner] of [[0, m0, 1], [m1, face.length, -1]]) {
    face.panel((e0 + e1) / 2, 12.7, e1 - e0, 0.45, TRIM)
    const near = inner > 0 ? e1 - 3.3 : e0 + 3.3
    face.panel(near, 5.6, 1.9, 4.2, TRIM, 0.08).window(near, 5.3, 1.3, 2.5)
    face.panel(near, 8, 2.6, 0.7, TRIM, 0.16).window(near, 9.6, 0.8, 1.2, { bars: false })
    const [w0, w1] = inner > 0 ? [e0 + 1, e1 - 6.5] : [e0 + 6.5, e1 - 1]
    face.windows({ from: w0, to: w1, count: 4, ys: [2.4, 6.3], w: 1.15, h: 1.7 })
    face.windows({ from: w0, to: w1, count: 3, ys: [10.2], w: 0.6, h: 0.6, bars: false })
  }

  // Climbing plants on the piers
  const step = (to - from) / INSTITUTE.arches.count
  const out = flip ? 0.25 : -0.25
  for (let i = 0; i <= INSTITUTE.arches.count; i++) {
    const z = from + step * i
    for (const [y, r] of [[-0.2, 0.4], [1.2, 0.5], [2.6, 0.7], [3.9, 1.05]]) {
      kit.blob(a[0] + out, y, z + Math.sin(i * 5 + y) * 0.25, 0.4, 0.95, r, vines[(i + Math.round(y)) & 1])
    }
    if (i < INSTITUTE.arches.count) kit.blob(a[0] + out, 4.2, z + step / 2, 0.35, 0.4, step * 0.35, vines[i & 1])
  }
}

function addPool(kit) {
  const [x0, x1, z0, z1] = [-99.7, -60.6, -170.2, -162.4]
  const [top, water] = [-0.7, -0.88]
  for (const z of [z0, z1 - 0.5]) kit.box(x0, x1, -3, top, z, z + 0.5, COPING)
  for (const x of [x0, x1 - 0.5]) kit.box(x, x + 0.5, -3, top, z0 + 0.5, z1 - 0.5, COPING)
  const slab = (xa, xb, za, zb, y, color) =>
    kit.faces([[[xa, y, za], [xb, y, za], [xb, y, zb], [xa, y, zb]]], color)
  slab(x0 + 0.5, x1 - 0.5, z0 + 0.5, z1 - 0.5, water, '#2d5f8c')
  // Dark bands like a DNA sequencing gel. The real sequence of bands is not copied.
  for (let lane = 0; lane < 8; lane++) {
    for (let i = 0; i < 34; i++) {
      if ((i * 7 + lane * 5 + ((i * lane) % 3)) % 6 > 1) continue
      const x = x0 + 1 + i * 1.1
      const z = z0 + 0.75 + lane * 0.8
      slab(x, x + 1.1, z, z + 0.7, water + 0.01, (i + lane) % 2 ? '#1f3f66' : '#6b4340')
    }
  }
}

export function createBeckmanInstitute({ base }, heightAt) {
  const kit = createKit()
  const ground = (x, z) => heightAt(x, z) - base
  const { from, to } = INSTITUTE.arches
  const [xw, xe] = [-157, -104.4]
  const [iw, ie] = [-141.8, -119.4] // court side of each wing

  // North and south blocks
  for (const [z0, z1, c0, c1] of [[-202, from, -202, -178.6], [to, -130.6, -153.8, -130.6]]) {
    kit.box(xw, iw, -3, 13, z0, z1, WALL).box(ie, xe, -3, 13, z0, z1, WALL)
    kit.box(iw, ie, -3, 12.6, c0, c1, WALL)
    kit.box(xw - 0.35, xe + 0.35, 12.95, 13.3, z0 < -190 ? z0 - 0.35 : z0, z1 > -140 ? z1 + 0.35 : z1, TRIM)
  }
  for (const ring of [
    [[iw, -178.6], [-138.7, -178.6], [iw, -175.5]], [[ie, -178.6], [-123.6, -178.6], [ie, -174.4]],
    [[iw, -153.8], [-139.1, -153.8], [iw, -156.5]], [[ie, -153.8], [-123.5, -153.8], [ie, -157.9]],
  ]) kit.prism(ring, -3, 12.6, WALL)

  // The two wings, with the passage running through under them
  const arches = { ...fromStart(INSTITUTE.arches), y0: -2, y1: 3.9, depth: 0.8, color: WALL }
  for (const [x0, x1] of [[xw, iw], [ie, xe]]) {
    kit.box(x0, x1, 3.9, 15.7, from, to, WALL)
    kit.box(x0 + 0.6, x1 - 0.6, 13, 15.7, -188, -144.2, WALL)
    kit.roof(x0 - 0.8, x1 + 0.8, -188.8, -143.4, 15.7, 17.2, { axis: 'z', hips: [7, 7], color: TILE })
    kit.face([x0, from], [x0, to]).arcade(arches)
    kit.face([x1, to], [x1, from]).arcade(arches)
    kit.floor(x0, x1, from, to, ground, '#a5735d')
  }
  addFront(kit, [xw, -202], [xw, -130.6], ['#a02845', '#4d6f33'])
  addFront(kit, [xe, -130.6], [xe, -202], ['#4f7a35', '#628c40'])
  kit.face([xe, -202], [xw, -202]).windows({ from: 1, to: 51.6, count: 13, ys: [2.4, 6.3, 9.8], w: 1.2, h: 1.7 })
  kit.face([xw, -130.6], [xe, -130.6]).windows({ from: 1, to: 51.6, count: 13, ys: [2.4, 6.3, 9.8], w: 1.2, h: 1.7 })
  const court = { count: 5, w: 1.3, h: 1.8 }
  kit.face([-138.7, -178.6], [-123.6, -178.6]).windows({ ...court, ys: [6.3, 9.8] })
    .windows({ ...court, ys: [2], skip: [2] }).door(7.55, ground(-131.1, -178), 'glass')
  kit.face([-123.5, -153.8], [-139.1, -153.8]).windows({ ...court, ys: [6.3, 9.8] })
    .windows({ ...court, ys: [2], skip: [2] }).door(7.8, ground(-131.3, -154.4), 'glass')
  // Doors inside both passages. Their exact place is a guess.
  for (const [x0, x1] of [[xw, iw], [ie, xe]]) {
    const x = (x0 + x1) / 2
    kit.face([x0, from], [x1, from]).door((x1 - x0) / 2, ground(x, from + 0.6), 'glass', { canopy: false, step: false })
    kit.face([x1, to], [x0, to]).door((x1 - x0) / 2, ground(x, to - 0.6), 'glass', { canopy: false, step: false })
  }
  kit.face([iw, -156.5], [iw, -175.5]).windows({ count: 6, ys: [6.3, 9.8], w: 1.3, h: 1.8 })
  kit.face([ie, -174.4], [ie, -157.9]).windows({ count: 5, ys: [6.3, 9.8], w: 1.3, h: 1.8 })

  // Court fountain
  const [fx, fz] = [-130.6, -166.5]
  const y = ground(fx, fz)
  kit.add(new THREE.CylinderGeometry(1.9, 1.9, 0.5, 16).translate(fx, y + 0.2, fz), COPING)
  kit.add(new THREE.CircleGeometry(1.6, 16).rotateX(-Math.PI / 2).translate(fx, y + 0.47, fz), '#3b6c8c')
  kit.add(new THREE.CylinderGeometry(0.7, 0.2, 0.9, 12).translate(fx, y + 0.85, fz), COPING)
  addPool(kit)

  const group = new THREE.Group()
  group.position.y = base
  group.add(kit.build('beckman-institute'))
  for (const [x, angle] of [[xw - 0.12, -Math.PI / 2], [xe + 0.12, Math.PI / 2]]) {
    group.add(createLettering('B E C K M A N                  I N S T I T U T E', {
      x, y: 11.75, z: (from + to) / 2, angle, height: 1.25, color: '#8f8769',
    }))
  }
  return group
}
