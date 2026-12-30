import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { createCopies, random } from './instances.js'
import { addLeaves, createLeafMaterial } from './leaves.js'
import { paint } from './paint.js'

const DETAIL_DISTANCE = 70 // meters. Trees farther away use a simpler shape.
const UPDATE_DISTANCE = 8 // re-sort near and far after moving this much
const TRUNK = '#7a6450'
const LEAF_LOW = new THREE.Color('#66874a')
const LEAF_HIGH = new THREE.Color('#8fae60')

const mixed = new THREE.Color()
const leafColor = (y) =>
  mixed.copy(LEAF_LOW).lerp(LEAF_HIGH, THREE.MathUtils.smoothstep(y, 0.35, 0.95))
const trunkColor = new THREE.Color(TRUNK)

// All shapes are 1 tall with a crown radius of 1, then scaled to each tree.
function trunk(top, sides, radius) {
  const g = new THREE.CylinderGeometry(radius * 0.6, radius, top, sides, 1, true).toNonIndexed()
  const { uv } = g.attributes
  addLeaves(paint(g.translate(0, top / 2, 0), () => trunkColor))
  // Bark is the leaf image, stretched tall and faint
  for (let i = 0; i < uv.count; i++) g.attributes.leaf.setXYZ(i, uv.getX(i), uv.getY(i) * 0.35, 0.45)
  return g
}

function blob(x, y, z, width, height, detail, seed) {
  const g = new THREE.IcosahedronGeometry(1, detail)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    // The seed uses the position, so corners shared by triangles stay joined.
    const key = Math.round(p.getX(i) * 50) + Math.round(p.getY(i) * 50) * 7 + Math.round(p.getZ(i) * 50) * 13
    const k = 0.86 + 0.28 * random(key + seed)
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k)
  }
  // Lit as one round shape instead of separate facets
  g.setAttribute('normal', new THREE.BufferAttribute(p.array.slice(), 3))
  g.scale(width, height, width).translate(x, y, z)
  g.normalizeNormals()
  return addLeaves(paint(g, leafColor), [x, y, z, height], 1.1)
}

const nearTree = () => mergeGeometries([
  trunk(0.5, 6, 0.07),
  blob(0.05, 0.72, 0, 0.72, 0.28, 1, 1),
  blob(0.42, 0.56, 0.2, 0.55, 0.2, 1, 2),
  blob(-0.4, 0.58, 0.25, 0.56, 0.21, 1, 3),
  blob(-0.05, 0.55, -0.45, 0.55, 0.2, 1, 4),
])
const farTree = () => mergeGeometries([trunk(0.5, 3, 0.08), blob(0, 0.63, 0, 0.98, 0.37, 0, 5)])

function palmTree() {
  const position = []
  const fronds = 11
  for (let i = 0; i < fronds; i++) {
    const a = (i / fronds) * 2 * Math.PI
    const droop = i % 2 ? 0.9 : 0.96
    const at = (r, y, side) => [
      Math.cos(a) * r - Math.sin(a) * side, y, Math.sin(a) * r + Math.cos(a) * side,
    ]
    const root = at(0, 0.955, 0)
    const left = at(0.6, droop + 0.03, 0.17)
    const right = at(0.6, droop + 0.03, -0.17)
    position.push(...root, ...left, ...right, ...left, ...at(1.05, droop - 0.05, 0), ...right)
  }
  const crown = new THREE.BufferGeometry()
  crown.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  crown.setAttribute('normal', new THREE.Float32BufferAttribute(
    position.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3))
  return mergeGeometries([trunk(0.96, 6, 0.12), addLeaves(paint(crown, () => mixed.set('#6f8a4a')))])
}

export function createTrees({ trees }, heightAt) {
  const group = new THREE.Group()
  const matrix = new THREE.Matrix4()
  const quaternion = new THREE.Quaternion()
  const up = new THREE.Vector3(0, 1, 0)

  const items = trees.map(([x, z, height, radius], i) => {
    quaternion.setFromAxisAngle(up, random(i) * Math.PI * 2)
    // Tall and thin means a palm here. That is a guess from the shape alone.
    const palm = height > 13 && radius < 2.6
    const width = palm ? Math.max(1.6, radius) : radius * 1.1
    matrix.compose(
      new THREE.Vector3(x, heightAt(x, z) - 0.1, z), quaternion,
      new THREE.Vector3(width, height, width),
    )
    const tint = 0.82 + 0.36 * random(i + 0.5)
    return {
      x, z, palm,
      matrix: matrix.toArray(),
      color: [tint * (0.92 + 0.2 * random(i + 0.7)), tint, tint * 0.92],
    }
  })

  function createLayer(geometry, capacity, side) {
    const copies = createCopies(geometry, createLeafMaterial(side), capacity)
    group.add(copies.mesh)
    return copies
  }

  const palms = items.filter((t) => t.palm)
  const broad = items.filter((t) => !t.palm)
  createLayer(palmTree(), palms.length, THREE.DoubleSide).show(palms)
  const near = createLayer(nearTree(), broad.length)
  const far = createLayer(farTree(), broad.length)

  let sortedAt = null
  return {
    group,
    update({ x, z }) {
      if (sortedAt && Math.hypot(x - sortedAt.x, z - sortedAt.z) < UPDATE_DISTANCE) return
      sortedAt = { x, z }
      const isNear = (t) => Math.hypot(t.x - x, t.z - z) < DETAIL_DISTANCE
      near.show(broad.filter(isNear))
      far.show(broad.filter((t) => !isNear(t)))
    },
  }
}
