import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { paint } from '../paint.js'
import { addSurface, createSurfaceMaterial } from '../surface.js'
import { addBounceLight } from './kit.js'
import { BECKMAN as B } from './plans.js'

const WHITE = '#f4f1ea'
const CEILING = '#efe9dc'
const GLASS = '#1d2630'
const FRAME = '#3f5063'
const BRONZE = '#4a423b'
const STEP = '#b9b1a3'

const TAU = Math.PI * 2
const solid = (geometry, color) => {
  const c = new THREE.Color(color)
  return paint(geometry, () => c)
}
const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z)

function createRoof() {
  const edge = B.rimRadius - 1.95 // where the cone meets the flat rim
  const profile = [
    [edge + 0.15, B.rimTop], [edge, B.apex - B.slope * edge], [edge / 2, B.apex - (B.slope * edge) / 2],
    [0, B.apex],
  ].map(([r, y]) => new THREE.Vector2(r, y))
  return solid(new THREE.LatheGeometry(profile, 64), WHITE)
}

/** One slice of the flat rim, with its half-round opening. */
function createRimSlice() {
  const half = Math.PI / B.openings
  const inner = B.rimRadius - 2
  const at = (r, a) => new THREE.Vector2(Math.sin(a) * r, Math.cos(a) * r)
  const shape = new THREE.Shape([
    at(inner, -half), at(inner, half), at(B.rimRadius, half), at(B.rimRadius, 0), at(B.rimRadius, -half),
  ])
  const flatSide = B.rimRadius - 0.5
  const hole = []
  for (let i = 0; i <= 10; i++) {
    const a = (i / 10) * Math.PI
    hole.push(new THREE.Vector2(Math.cos(a) * 0.95, flatSide - Math.sin(a) * 0.85))
  }
  shape.holes.push(new THREE.Path(hole))
  return new THREE.ExtrudeGeometry(shape, { depth: B.rimTop - B.ceiling, bevelEnabled: false })
    .rotateX(Math.PI / 2)
    .translate(0, B.rimTop, 0)
}

/** A slender column that flares into the ceiling, so neighbors form an arch. */
function createColumn() {
  const flareStart = B.ceiling - 1.9
  const reach = Math.PI * (B.columnRadius / B.columns) // halfway to the next column
  // [height, half width along the ring, half width toward the center]
  const sections = [[-0.6, 0.34, 0.34], [flareStart, 0.26, 0.26]]
  for (let i = 1; i <= 7; i++) {
    const a = (i / 7) * (Math.PI / 2)
    const spread = 1 - Math.cos(a)
    sections.push([
      flareStart + Math.sin(a) * 1.9, 0.26 + spread * (reach - 0.26), 0.26 + spread * 1.35,
    ])
  }
  const outline = [[-1, -0.7], [-0.7, -1], [0.7, -1], [1, -0.7], [1, 0.7], [0.7, 1], [-0.7, 1], [-1, 0.7]]
  const position = []
  const index = []
  const n = outline.length
  sections.forEach(([y, w, d], s) => {
    for (const [x, z] of outline) position.push(x * w, y, z * d)
    if (!s) return
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n
      const a = (s - 1) * n
      const b = s * n
      index.push(a + i, b + i, a + j, a + j, b + i, b + j)
    }
  })
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g.translate(0, 0, B.columnRadius)
}

/** Six globes in a cluster: the hanging lamps and the finial both use it. */
function createCluster(size) {
  const r = size * 0.3
  const offset = size * 0.36
  return mergeGeometries(
    [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map((d) =>
      new THREE.SphereGeometry(r, 7, 5).translate(...d.map((v) => v * offset))),
  )
}

const around = (count, start, create) =>
  Array.from({ length: count }, (_, i) => create().rotateY(((i + start) / count) * TAU))

function createEntrance() {
  const width = 3.7
  const z = B.wallRadius + 0.12
  const top = B.ceiling
  const bar = (w, h, x, y) => solid(box(w, h, 0.12, x, y, z + 0.05), FRAME)
  return [
    solid(box(width, top + 0.5, 0.2, 0, top / 2 - 0.25, z - 0.05), GLASS),
    bar(0.1, top, -width / 2, top / 2), bar(0.1, top, width / 2, top / 2), bar(0.07, top, 0, top / 2),
    bar(width, 0.14, 0, 2.75), bar(width, 0.08, 0, 6.3), bar(width, 0.1, 0, 0.05),
    bar(0.12, 2.75, -width / 4, 1.37), bar(0.12, 2.75, width / 4, 1.37),
  ]
}

function createDiamondTexture() {
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#f2eee5'
  ctx.fillRect(0, 0, size, size)
  ctx.strokeStyle = '#bdb5a5'
  ctx.lineWidth = 3
  ctx.beginPath()
  // Drawn past the corners, so the lines join up where the image repeats
  ctx.moveTo(-size, -size)
  ctx.lineTo(size * 2, size * 2)
  ctx.moveTo(size * 2, -size)
  ctx.lineTo(-size, size * 2)
  ctx.stroke()
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.repeat.set(B.columns * 3, 7)
  texture.anisotropy = 8
  return texture
}

/** Steps up from the mall. They sit just above the sloping ground you walk on. */
function createSteps(base, heightAt) {
  const parts = []
  const count = 5
  const [front, back] = [36.6, 32.2] // meters south of the center, from OpenStreetMap
  const depth = (front - back) / count
  const width = 8
  for (let i = 0; i < count; i++) {
    const z = front - depth * (i + 0.5)
    const top = heightAt(B.x, B.z + z - depth / 2) - base + 0.02
    parts.push(solid(box(width, 0.6, depth, 0, top - 0.3, z), STEP))
  }
  const y = (z) => heightAt(B.x, B.z + z) - base
  for (const x of [-width / 2, width / 2]) {
    for (const z of [front, back]) parts.push(solid(box(0.05, 1, 0.05, x, y(z) + 0.45, z), BRONZE))
    const rail = box(0.05, 0.05, Math.hypot(front - back, y(front) - y(back)), 0, 0, 0)
    rail.rotateX(Math.atan2(y(back) - y(front), front - back))
    rail.translate(x, (y(front) + y(back)) / 2 + 0.95, (front + back) / 2)
    parts.push(solid(rail, BRONZE))
  }
  return parts
}

export function createBeckmanAuditorium(building, heightAt) {
  const lampRadius = (B.wallRadius + B.columnRadius) / 2 + 0.3
  const lampHeight = 3.1
  const cord = B.ceiling - lampHeight
  const { offset, radius, top } = B.discs

  const parts = [
    createRoof(),
    solid(mergeGeometries(around(B.openings, 0, createRimSlice)), WHITE),
    solid(new THREE.RingGeometry(B.wallRadius - 0.1, B.rimRadius - 1.9, 64, 1)
      .rotateX(Math.PI / 2).translate(0, B.ceiling, 0), CEILING),
    solid(mergeGeometries(around(B.columns, 0.5, createColumn)), WHITE),
    // One lamp in every second bay, starting beside the entrance
    solid(mergeGeometries(around(B.columns / 2, 0.5, () =>
      createCluster(0.8).translate(0, lampHeight, lampRadius))), BRONZE),
    solid(mergeGeometries(around(B.columns / 2, 0.5, () =>
      box(0.025, cord, 0.025, 0, lampHeight + cord / 2, lampRadius))), BRONZE),
    // Finial
    solid(new THREE.CylinderGeometry(0.03, 0.09, 3.1, 6).translate(0, B.apex + 1.5, 0), BRONZE),
    solid(createCluster(0.95).translate(0, B.apex + 1.05, 0), BRONZE),
    solid(createCluster(0.95).translate(0, B.apex + 2.15, 0), BRONZE),
    ...createEntrance(),
    ...createSteps(building.base, heightAt),
  ]
  for (const x of [-offset, offset]) {
    for (const z of [-offset, offset]) {
      parts.push(solid(new THREE.CylinderGeometry(radius, radius, 0.16, 32).translate(x, top - 0.08, z), WHITE))
      parts.push(solid(new THREE.CylinderGeometry(radius * 0.45, radius * 0.45, 1.2, 16).translate(x, top - 0.7, z), CEILING))
    }
  }

  const group = new THREE.Group()
  group.name = 'beckman-auditorium'
  group.position.set(B.x, building.base, B.z)
  // Fully merged: one draw call per eye, plus one for the patterned wall
  group.add(new THREE.Mesh(
    addBounceLight(addSurface(mergeGeometries(parts))),
    createSurfaceMaterial()))
  group.add(new THREE.Mesh(
    new THREE.CylinderGeometry(B.wallRadius, B.wallRadius, B.ceiling + 0.6, 96, 1, true)
      .translate(0, B.ceiling / 2 - 0.3, 0),
    new THREE.MeshLambertMaterial({ map: createDiamondTexture() })))
  return group
}
