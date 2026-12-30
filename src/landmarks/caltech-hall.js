import * as THREE from 'three'
import { createKit, createLettering } from './kit.js'
import { HALL } from './plans.js'

const WHITE = '#efebe2'
const STONE = '#a59f97'
const GLASS = '#2b353f'
const LINE = '#4a545d'
const METAL = '#3c4248'
const COPING = '#c4beb2'

/** Plan of a service shaft: straight sides and a hollowed outer face. `dir` is -1 west, 1 east. */
function shaftPlan(inner, outer, z0, z1, dir) {
  const ring = [[inner, z0]]
  for (let i = 0; i <= 8; i++) {
    const t = i / 4 - 1
    ring.push([outer - dir * (1 - t * t), z0 + ((z1 - z0) * i) / 8])
  }
  return [...ring, [inner, z1]]
}

function addTower(kit, ground) {
  const [x0, x1, z0, z1] = HALL.tower
  const [bottom, top] = [4.3, 40.5]
  kit.box(x0, x1, bottom, top, z0, z0 + 0.8, WHITE).box(x0, x1, bottom, top, z1 - 0.8, z1, WHITE)
  kit.box(x0, x1, bottom, 6.9, z0 + 0.8, z1 - 0.8, WHITE).box(x0, x1, 39.8, top, z0 + 0.8, z1 - 0.8, WHITE)
  kit.box(x0 + 0.4, x1 - 0.4, 6.9, 39.8, z0 + 0.8, z1 - 0.8, GLASS)

  // Glazing bars on the east and west faces
  for (const [a, b] of [[[x0 + 0.4, z0], [x0 + 0.4, z1]], [[x1 - 0.4, z1], [x1 - 0.4, z0]]]) {
    const face = kit.face(a, b)
    const width = face.length - 1.6
    for (let i = 1; i < 17; i++) face.panel(0.8 + width / 2, 6.9 + (32.9 * i) / 17, width, 0.07, LINE)
    for (let i = 1; i < 14; i++) face.panel(0.8 + (width * i) / 14, 23.35, 0.06, 32.9, LINE)
  }

  const [w, e] = [[-92, 88, 96.4], [-61.4, 88.4, 96.4]]
  kit.prism(shaftPlan(x0 + 0.5, ...[w[0], w[1], w[2]], -1), -2, 44.2, STONE)
  kit.prism(shaftPlan(x1 - 0.5, ...[e[0], e[1], e[2]], 1), -2, 44.2, STONE)
  kit.box(-84, -69, top, 42.8, 85, 99.5, '#b9b5ac') // rooftop equipment

  // Open ground floor
  const [cx0, cx1, cz0, cz1] = HALL.core
  kit.box(cx0, cx1, -2, bottom, cz0, cz1, '#26292c')
  // Doors on the two open sides. Their exact place is a guess.
  const middle = (cx1 - cx0) / 2
  kit.face([cx1, cz0], [cx0, cz0]).door(middle, ground(-75.5, cz0 - 1), 'glass', { canopy: false, step: false })
  kit.face([cx0, cz1], [cx1, cz1]).door(middle, ground(-75.5, cz1 + 1), 'glass', { canopy: false, step: false })
  for (const x of [x0, -79.7, -71.8, x1 - 0.8]) {
    for (const z of [z0, z1 - 0.8]) kit.box(x, x + 0.8, -2, bottom, z, z + 0.8, WHITE)
  }
}

function addPavilion(kit) {
  const { x, z, radius, top } = HALL.pavilion
  const drum = (r0, r1, y0, y1, color, sides = 32) =>
    kit.add(new THREE.CylinderGeometry(r1, r0, y1 - y0, sides).translate(x, (y0 + y1) / 2, z), color)
  drum(radius - 0.2, radius - 0.1, -1.2, -0.25, COPING)
  drum(radius - 1.1, radius - 0.8, -0.25, top - 0.6, GLASS)
  drum(radius - 0.5, radius + 0.25, top - 0.7, top - 0.1, WHITE)
  drum(radius + 0.25, radius - 0.4, top - 0.1, top, WHITE)
  for (let i = 0; i < 8; i++) {
    // Leans outward toward the roof
    const leg = new THREE.BoxGeometry(0.45, top - 0.2, 0.5).rotateX(0.07).translate(0, top / 2 - 0.45, radius - 0.5)
    kit.add(leg.rotateY(((i + 0.5) / 8) * Math.PI * 2).translate(x, 0, z), WHITE)
  }
  for (let i = 0; i < 24; i++) {
    const bar = new THREE.BoxGeometry(0.07, top - 0.5, 0.07).translate(0, top / 2 - 0.4, radius - 0.88)
    kit.add(bar.rotateY((i / 24) * Math.PI * 2).translate(x, 0, z), '#8d8a84')
  }
  kit.box(-64, -58, -1, 4, 88.6, 95.2, GLASS)
}

function addPond(kit, ground) {
  const edge = (x0, x1, z0, z1) => {
    // Short pieces, so it follows the ground
    const long = Math.max(x1 - x0, z1 - z0)
    const count = Math.ceil(long / 2)
    const [dx, dz] = x1 - x0 === long ? [long / count, 0] : [0, long / count]
    for (let i = 0; i < count; i++) {
      const [xa, za] = [x0 + dx * i, z0 + dz * i]
      const [xb, zb] = [dx ? xa + dx : x1, dz ? za + dz : z1]
      const y = ground((xa + xb) / 2, (za + zb) / 2)
      kit.box(xa, xb, y - 0.4, y + 0.14, za, zb, COPING)
    }
  }
  for (const [x0, x1] of [[-65.5, -34.1], [-31.7, -12.3]]) {
    edge(x0 - 0.4, x1 + 0.4, 83.8, 84.2)
    edge(x0 - 0.4, x1 + 0.4, 99.4, 99.8)
    if (x0 > -60) edge(x0 - 0.4, x0, 84.2, 99.4)
    edge(x1, x1 + 0.4, 84.2, x0 > -60 ? 89.8 : 99.4)
    if (x0 > -60) edge(x1, x1 + 0.4, 93.8, 99.4)
  }

  // The fountain's metal wings. Position from lidar, shape simplified from photos.
  const [x, z] = [-21.7, 91.8]
  const y = ground(x, z)
  const wing = (angle, length, rise) => {
    const at = (r, side, h) => [
      x + Math.cos(angle) * r - Math.sin(angle) * side, y + h, z + Math.sin(angle) * r + Math.cos(angle) * side,
    ]
    const top = [at(-0.6, -0.7, 0.3), at(length, -0.15, rise), at(length * 0.95, 0.2, rise), at(0.2, 1, 0.35)]
    kit.faces([top], METAL).faces([top], METAL, [0, -1, 0])
  }
  wing(0.35, 3.9, 0.95)
  wing(2.5, 3.9, 1.25)
  wing(4.3, 3, 0.7)
  kit.add(new THREE.CylinderGeometry(0.5, 0.8, 0.45, 10).translate(x, y + 0.1, z), METAL)
  kit.add(new THREE.ConeGeometry(0.13, 2.1, 6).translate(x, y + 1.3, z), '#e4eef2')
}

export function createCaltechHall({ base }, heightAt) {
  const kit = createKit()
  const ground = (x, z) => heightAt(x, z) - base
  addTower(kit, ground)
  addPavilion(kit)
  addPond(kit, ground)
  for (const [x, z] of HALL.planters) {
    const y = ground(x, z)
    kit.add(new THREE.CylinderGeometry(0.75, 0.7, 1.2, 14).translate(x, y + 0.5, z), WHITE)
    kit.blob(x, y + 1.6, z, 0.95, 0.65, 0.95, '#3f5a2c')
  }
  for (const [x, z] of [[-91.9, 89], [-91.3, 90.9], [-91.3, 93.5], [-91.9, 95.4]]) {
    kit.add(new THREE.CylinderGeometry(0.16, 0.16, 1, 8).translate(x, 6.5, z), '#b9bcbe')
  }
  const group = new THREE.Group()
  group.position.y = base
  group.add(kit.build('caltech-hall'), createLettering('C A L T E C H   H A L L', {
    x: -91.5, y: 5.2, z: 92.2, angle: -Math.PI / 2, height: 0.55, color: '#ecc983', font: 'Arial, sans-serif',
  }))
  return group
}
