import * as THREE from 'three'
import { BASE_COLOR, createGroundMaterial } from './ground-material.js'

const CHUNK_CELLS = 55 // 220 m, so parts of the ground out of view are skipped
const SKIRT = 3000 // meters the plain ground continues past the mapped area

export function createTerrain(campus, skyColor, createShadows) {
  const { area, heights } = campus
  const { cols, rows, step } = campus.terrain
  const at = (c, r) => heights[r * cols + c]

  /** Ground height, on exactly the same triangles that are drawn. */
  function heightAt(x, z) {
    const gx = Math.min(cols - 1.001, Math.max(0, (x - area.minX) / step))
    const gz = Math.min(rows - 1.001, Math.max(0, (z - area.minZ) / step))
    const c = Math.floor(gx)
    const r = Math.floor(gz)
    const u = gx - c
    const v = gz - r
    const right = at(c + 1, r)
    const below = at(c, r + 1)
    if (u + v <= 1) {
      const corner = at(c, r)
      return corner + u * (right - corner) + v * (below - corner)
    }
    const corner = at(c + 1, r + 1)
    return corner + (1 - u) * (below - corner) + (1 - v) * (right - corner)
  }

  const { material, setTime } = createGroundMaterial(campus, skyColor, createShadows(heightAt))
  const group = new THREE.Group()
  const normal = new THREE.Vector3()

  function createChunk(c0, r0) {
    const c1 = Math.min(cols - 1, c0 + CHUNK_CELLS)
    const r1 = Math.min(rows - 1, r0 + CHUNK_CELLS)
    const w = c1 - c0 + 1
    const position = []
    const normals = []
    const uv = []
    const index = []
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        position.push(area.minX + c * step, at(c, r), area.minZ + r * step)
        // From neighboring heights, so there is no seam between chunks.
        normal.set(
          at(Math.max(0, c - 1), r) - at(Math.min(cols - 1, c + 1), r),
          2 * step,
          at(c, Math.max(0, r - 1)) - at(c, Math.min(rows - 1, r + 1)),
        ).normalize()
        normals.push(normal.x, normal.y, normal.z)
        uv.push(c / (cols - 1), 1 - r / (rows - 1))
        if (c < c1 && r < r1) {
          const a = (r - r0) * w + (c - c0)
          index.push(a, a + w, a + 1, a + 1, a + w, a + w + 1)
        }
      }
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    geometry.setIndex(index)
    return new THREE.Mesh(geometry, material)
  }

  for (let r = 0; r < rows - 1; r += CHUNK_CELLS) {
    for (let c = 0; c < cols - 1; c += CHUNK_CELLS) group.add(createChunk(c, r))
  }

  // Plain ground from the edge of the map to the horizon
  const edge = []
  for (let c = 0; c < cols - 1; c++) edge.push([c, 0])
  for (let r = 0; r < rows - 1; r++) edge.push([cols - 1, r])
  for (let c = cols - 1; c > 0; c--) edge.push([c, rows - 1])
  for (let r = rows - 1; r > 0; r--) edge.push([0, r])
  const position = []
  const index = []
  edge.forEach(([c, r], i) => {
    const x = area.minX + c * step
    const z = area.minZ + r * step
    const out = SKIRT / Math.hypot(x, z)
    position.push(x, at(c, r), z, x * out, at(c, r), z * out)
    const a = i * 2
    const b = ((i + 1) % edge.length) * 2
    index.push(a, b, a + 1, b, b + 1, a + 1)
  })
  const skirt = new THREE.BufferGeometry()
  skirt.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  skirt.setAttribute('normal', new THREE.Float32BufferAttribute(
    position.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3))
  skirt.setIndex(index)
  group.add(new THREE.Mesh(
    skirt, new THREE.MeshLambertMaterial({ color: BASE_COLOR, side: THREE.DoubleSide })))

  return { group, heightAt, setTime }
}
