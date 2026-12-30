import * as THREE from 'three'
import { createKit } from './kit.js'
import { CAHILL } from './plans.js'

const PANELS = ['#bd6246', '#c4694d', '#b45a40', '#ca7256', '#bf6049']
const GLASS = '#27303a'
const SLOT = '#a9c3cc'
const TOP = 12.4

/** Repeatable "random" numbers, so the panels look the same on every visit. */
function createRandom(seed) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return s / 2147483647
  }
}

/** Uneven rows of panels, ribbon windows, and slanted glass slots. */
function addFacade(kit, a, b, random) {
  const face = kit.face(a, b)
  const { length } = face
  const rows = 8
  const h = (TOP - CAHILL.lift) / rows
  for (let r = 0; r < rows; r++) {
    for (let x = 0; x < length - 0.01;) {
      let w = 2 + random() * 3
      if (length - x - w < 1.2) w = length - x
      const color = PANELS[Math.floor(random() * PANELS.length)]
      face.panel(x + w / 2, CAHILL.lift + h * (r + 0.5), w - 0.05, h - 0.05, color, 0.05)
      x += w
    }
  }
  if (length < 8) return
  for (const y of [5.7, 10]) {
    for (let x = 0.8 + random() * 2; x < length - 4;) {
      const w = Math.min(4 + random() * 8, length - x - 0.8)
      face.panel(x + w / 2, y, w, 1.35, GLASS, 0.1)
      for (let i = 1; i < w / 1.6; i++) face.panel(x + i * 1.6, y, 0.06, 1.35, '#4b4240', 0.12)
      x += w + 1.4 + random() * 2.5
    }
  }
  for (let x = 6 + random() * 5; x < length - 3; x += 11 + random() * 8) {
    const [lean, w] = [random() * 2 - 1, 0.5 + random() * 0.5]
    const slot = new THREE.Shape([
      new THREE.Vector2(x, CAHILL.lift), new THREE.Vector2(x + w, CAHILL.lift),
      new THREE.Vector2(x + w * 1.7 + lean, TOP), new THREE.Vector2(x + lean, TOP),
    ])
    face.place(new THREE.ShapeGeometry(slot).translate(0, 0, 0.15), SLOT)
  }
}

export function createCahillCenter({ base }, heightAt) {
  const kit = createKit()
  const random = createRandom(2009)
  const { outline, ground, lift, columns } = CAHILL

  kit.prism(outline, lift, TOP, '#8a5444')
  outline.forEach((p, i) => addFacade(kit, outline[(i + 1) % outline.length], p, random))
  // White underside of the floors that reach out over the entrance
  kit.prism(outline, lift - 0.12, lift, '#f0ede6')
  kit.box(-112, -65, TOP, 15.1, 229.5, 251, '#9d9a94').box(-112, -105, 15.1, 17.2, 236.5, 250, '#8a8883')

  const [x0, x1, z0, z1] = ground
  kit.box(x0, x1, -3, lift - 0.1, z0, z1, '#33414b')
  for (const [a, b] of [[[x1, z0], [x0, z0]], [[x0, z1], [x1, z1]], [[x1, z1], [x1, z0]], [[x0, z0], [x0, z1]]]) {
    const face = kit.face(a, b)
    const count = Math.round(face.length / 2)
    for (let i = 0; i <= count; i++) face.panel((face.length * i) / count, 0, 0.09, 6, '#b9b6ae')
    face.panel(face.length / 2, 0.9, face.length, 0.08, '#b9b6ae')
  }
  // Doors on the street side and under the overhang. Their exact place is a guess.
  const north = kit.face([x1, z0], [x0, z0])
  north.door(north.length / 2, heightAt((x0 + x1) / 2, z0 - 0.6) - base, 'glass')
  const east = kit.face([x1, z1], [x1, z0])
  east.door(z1 - 242.5, heightAt(x1 + 0.6, 242.5) - base, 'glass')
  for (const [x, z] of columns) {
    kit.add(new THREE.CylinderGeometry(0.33, 0.33, lift + 3, 12, 1, true).translate(x, (lift - 3) / 2, z), '#ece9e1')
  }

  const mesh = kit.build('cahill-center')
  mesh.position.y = base
  return mesh
}
