import * as THREE from 'three'
import { createKit, createLettering } from './kit.js'
import { HAMEETMAN as H } from './plans.js'

const WALL = '#efeeea'
const JOINT = '#d3d1cb'
const FRAME = '#33363a'
const GLASS = '#3d4f58'
const PIER = '#8d8c90'
const RED = '#e62a35'
const PATIO = '#c9c4ba'
const ORANGE = '#e8643a'
const TEAK = '#b98549'

/** Floor-to-ceiling glass with thin dark posts. */
function glaze(face, from, to, bottom, top) {
  const middle = (from + to) / 2
  face.panel(middle, (bottom + top) / 2, to - from, top - bottom, GLASS, 0.04)
  const count = Math.max(1, Math.round((to - from) / 1.4))
  for (let i = 0; i <= count; i++) {
    face.panel(from + ((to - from) * i) / count, (bottom + top) / 2, 0.07, top - bottom, FRAME, 0.07)
  }
}

/** Window in a deep dark metal frame. */
function framed(face, x, y, w, h, depth = 0.55) {
  const bar = (bw, bh, bx, by) =>
    face.place(new THREE.BoxGeometry(bw, bh, depth).translate(bx, by, depth / 2), FRAME)
  bar(w + 0.2, 0.1, x, y + h / 2)
  bar(w + 0.2, 0.1, x, y - h / 2)
  bar(0.1, h, x - w / 2, y)
  bar(0.1, h, x + w / 2, y)
  glaze(face, x - w / 2, x + w / 2, y - h / 2, y + h / 2)
}

function addTable(kit, x, z, y) {
  kit.add(new THREE.CylinderGeometry(0.6, 0.6, 0.06, 14).translate(x, y + 0.74, z), TEAK)
  kit.add(new THREE.CylinderGeometry(0.035, 0.035, 2.5, 6).translate(x, y + 1.25, z), FRAME)
  kit.add(new THREE.CylinderGeometry(0.25, 0.3, 0.08, 10).translate(x, y + 0.04, z), FRAME)
  const shade = () => new THREE.ConeGeometry(1.45, 0.5, 8, 1, true).translate(x, y + 2.45, z)
  kit.add(shade(), ORANGE)
  const under = shade()
  under.scale(-1, 1, 1).translate(2 * x, 0, 0) // mirrored, to be seen from below
  kit.add(under, '#c65a38')
  for (let i = 0; i < 4; i++) {
    const part = (w, h, d, dy, dz) => kit.add(new THREE.BoxGeometry(w, h, d)
      .translate(0, dy, dz).rotateY((i * Math.PI) / 2 + 0.4).translate(x, y, z), TEAK)
    part(0.44, 0.05, 0.42, 0.44, 0.88)
    part(0.44, 0.5, 0.04, 0.7, 1.09)
    part(0.4, 0.42, 0.04, 0.21, 0.72)
    part(0.4, 0.42, 0.04, 0.21, 1.06)
  }
}

/** The red metal box around the Red Door's entrance. */
function addRedDoor(kit, north, ground) {
  const [x0, x1, z0, z1] = H.portal
  const y = ground((x0 + x1) / 2, z0)
  const top = y + 2.75
  const side = 0.32
  kit.box(x0, x0 + side, y - 0.5, top, z0, z1, RED).box(x1 - side, x1, y - 0.5, top, z0, z1, RED)
  kit.box(x0 + side, x1 - side, top - side, top, z0, z1, RED)
  // Seam halfway up, as on the real panels
  for (const x of [x0 - 0.005, x1 + 0.005]) {
    kit.box(x - 0.005, x + 0.005, y + 1.36, y + 1.38, z0, z1, '#7f141c')
  }
  const middle = north.length - ((x0 + x1) / 2 - H.north[0])
  const width = x1 - x0 - side * 2
  const door = (dx, dy, w, h, out, color) => north.panel(middle + dx, y + dy, w, h, color, out)
  door(0, 1.2, width, 2.45, 0.08, FRAME)
  for (const s of [-1, 1]) {
    door((s * width) / 4, 1.18, width / 2 - 0.16, 2.1, 0.1, '#7c919a')
    door(s * 0.12, 1.05, 0.05, 0.5, 0.14, '#d5d8da')
  }
  // Doormat, dark blue with an orange edge
  const mat = (inset, lift, color) => {
    const [a, b, c, d] = [x0 + side + inset, x1 - side - inset, z0 - 1.2 + inset, z0 + 0.5 - inset]
    kit.faces([[[a, c], [a, d], [b, d], [b, c]].map(([px, pz]) => [px, ground(px, pz) + lift, pz])], color)
  }
  mat(0, 0.07, '#e08a2c')
  mat(0.08, 0.08, '#262c3d')
  return { x: x1 + 0.03, y: y + 2, z: (z0 + z1) / 2 }
}

export function createHameetmanCenter({ base }, heightAt) {
  const kit = createKit()
  const ground = (x, z) => heightAt(x, z) - base
  const [nx0, nx1, nz0, nz1] = H.north
  const [sx0, sx1, sz0, sz1] = H.south
  const { ceiling, northTop, southTop, store, piers } = H

  // Upper floors
  kit.box(nx0, nx1, ceiling, northTop, nz0, nz1, WALL)
  kit.box(sx0, sx1, ceiling, southTop, sz0, sz1, WALL)
  kit.box(sx0 + 0.1, sx1 - 0.1, ceiling - 0.05, ceiling, sz0, sz1 - 0.1, '#4d4a4a')
  // Ground floor
  kit.box(nx0, nx1, -2, ceiling, nz0, nz1, WALL)
  kit.box(113.5, nx0, -2, ceiling, 44.6, sz0, WALL)
  kit.box(sx0, store, -2, ceiling, sz0, sz1, WALL)
  for (const [z0, z1] of piers) kit.box(145, sx1, -2, ceiling, z0, z1, PIER)

  const north = kit.face([nx1, nz0], [nx0, nz0])
  const east = kit.face([nx1, nz1], [nx1, nz0])
  const south = kit.face([sx0, sz1], [sx1, sz1])
  const outer = kit.face([sx1, sz1], [sx1, sz0])

  for (const [face, top] of [[north, northTop], [east, northTop], [south, southTop], [outer, southTop]]) {
    for (let y = ceiling + 1.4; y < top - 0.5; y += 1.4) face.panel(face.length / 2, y, face.length, 0.03, JOINT, 0.02)
  }

  // North wing: glass corner around the Red Door, framed windows above
  glaze(north, 0, 8.2, -0.2, ceiling - 0.05)
  glaze(east, 0, east.length, -0.8, ceiling - 0.05)
  framed(north, 5.6, 6.7, 3.8, 2.5)
  framed(east, east.length - 7, 6.7, 3.8, 2.5)
  framed(east, east.length - 14.5, 6.7, 3.8, 2.5)
  glaze(east, 4, 6.2, 5.3, 8)
  const [dx, dz] = H.eastDoor
  east.door(nz1 - dz, ground(dx + 0.6, dz), 'glass', { canopy: false, step: false })
  const west = kit.face([113.5, 44.6], [113.5, sz0])
  west.door(H.westDoor[1] - 44.6, ground(112.9, H.westDoor[1]), 'glass')
  const plaque = addRedDoor(kit, north, ground)

  // South wing: store windows, the open passage, and scattered slit windows
  glaze(south, 6, store - sx0, -1, ceiling - 0.05)
  glaze(kit.face([store, sz1], [store, sz0]), 0, sz1 - sz0, -1, ceiling - 0.05)
  framed(south, 20.8, 7, 1.9, 4)
  for (const [x, y] of [[3.3, 6.2], [9.2, 8.2], [11.8, 6.9], [15, 8.9], [17.8, 7.2], [25.2, 7.5], [29, 9.2]]) {
    south.panel(x, y, 0.55, 1.5, FRAME, 0.05).panel(x, y, 0.42, 1.38, GLASS, 0.07)
  }
  framed(outer, 5, 6.9, 1.9, 3.4)
  kit.box(146.2, 147.4, 0.6, 1.6, sz1, sz1 + 0.04, '#a8853d') // bronze plaque

  // Outdoor stair under its own roof
  const [tx0, tx1, tz0, tz1] = H.stair
  const foot = ground(tx1, tz0)
  const steps = 14
  const run = (tx1 - tx0 - 1.2) / steps
  for (let i = 0; i < steps; i++) {
    const x = tx1 - run * (i + 1)
    kit.box(x, x + run, foot - 0.6, foot + ((ceiling - foot) * (i + 1)) / steps, tz0 + 0.25, tz1, '#55585c')
  }
  kit.box(tx0, tx0 + 1.2, foot - 0.6, ceiling, tz0 + 0.25, tz1, '#55585c')
  const slope = [[tx0, ceiling + 1], [tx0 + 1.2, ceiling + 1], [tx1, foot + 1], [tx1, foot - 0.6], [tx0, foot - 0.6]]
  const shape = new THREE.Shape(slope.map((p) => new THREE.Vector2(...p)))
  kit.add(new THREE.ExtrudeGeometry(shape, { depth: 0.25, bevelEnabled: false }).translate(0, 0, tz0), WALL)
  kit.box(tx0, tx1, northTop - 0.9, northTop - 0.2, tz0, tz1, WALL)
  kit.box(tx0, tx0 + 0.3, ceiling, northTop - 0.9, tz0, tz1, WALL)

  // Patio
  kit.floor(nx1, 144.6, 24, sz0, ground, PATIO)
  for (const [x, z] of H.planters) {
    const s = 0.75
    const corners = [[x - s, z - s], [x - s, z + s], [x + s, z + s], [x + s, z - s]]
    kit.faces([corners.map(([px, pz]) => [px, ground(px, pz) + 0.07, pz])], '#5a4632')
  }
  for (const [x, z] of H.tables) addTable(kit, x, z, ground(x, z) + 0.05)

  const group = new THREE.Group()
  group.position.y = base
  group.add(
    kit.build('hameetman-center'),
    createLettering('R|D', {
      ...plaque, angle: Math.PI / 2, height: 0.62, color: '#ffffff', font: 'Arial, sans-serif',
    }),
    createLettering('H A M E E T M A N   C E N T E R', {
      x: 136.6, y: ceiling + 0.75, z: sz1 + 0.08, angle: 0, height: 0.75, color: '#3a3c40', font: 'Arial, sans-serif',
    }),
  )
  return group
}
