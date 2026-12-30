// The two long raised ponds of water lilies south of Baxter Hall. Their outlines
// come from OpenStreetMap; the rim, lilies and stone follow a photo of the east one.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { paint } from '../paint.js'
import { createRandom } from '../surface.js'
import { createKit } from './kit.js'

// Outer edges of the water: west, east, north, south
const EAST = [-2.17, 29.52, -29.02, -23.66]
const WEST = [-71.8, -43.66, -29.18, -24.31]
const RIM = { inside: 0.25, outside: 0.3, above: 0.35, cap: 0.2 }
const PATH = [-32.3, -29.2] // paving between the footway and the rim, north and south edge
const STONE = { x: 6, z: -21.6, width: 0.95, depth: 0.42, height: 1.65 } // estimate from the photo
const CONCRETE = '#c9c3b6'
const UNDER = '#aea89b' // the wall below the cap
const JOINT = '#77726a'

const NEAR = 70 // meters: from farther away the flat picture of the leaves is enough
const TILE = 4 // meters covered by the picture of the leaves
const PIXELS = 1024
const RAISED = 5.5 // leaves standing above the water, per square meter
const GREENS = ['#4c6b35', '#5f7f45', '#7b9869', '#41602f', '#9bb393', '#5a7a4a']
const FADED = ['#9c8140', '#8f6236', '#83833f', '#ab9152']
const PETALS = ['#f3eef0', '#eeb6cc', '#f6f0e4']

/** Outlines that nobody can walk through. */
export const LILY_POND_OUTLINES = [
  ...[EAST, WEST].map(([x0, x1, z0, z1]) => [x0 - RIM.outside, x1 + RIM.outside, z0 - RIM.outside, z1 + RIM.outside]),
  [STONE.x - STONE.width / 2, STONE.x + STONE.width / 2, STONE.z - STONE.depth / 2, STONE.z + STONE.depth / 2],
].map(([x0, x1, z0, z1]) => [[[x0, z0], [x1, z0], [x1, z1], [x0, z1]]])

/** Dark water crowded with floating leaves, drawn so that it repeats without a seam. */
function createLeafPicture() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = PIXELS
  const ctx = canvas.getContext('2d')
  const random = createRandom(23)
  const pick = (list) => list[Math.floor(random() * list.length)]
  ctx.fillStyle = '#12170f'
  ctx.fillRect(0, 0, PIXELS, PIXELS)
  const perMeter = PIXELS / TILE
  for (let i = 0; i < 900; i++) {
    const [x, y] = [random() * PIXELS, random() * PIXELS]
    const r = (0.07 + random() * 0.07) * perMeter
    const turn = random() * Math.PI * 2
    const color = pick(random() < 0.12 ? FADED : GREENS)
    const shine = random() * 0.65
    for (const ox of [0, x < r * 1.3 ? PIXELS : x > PIXELS - r * 1.3 ? -PIXELS : null]) {
      for (const oy of [0, y < r * 1.3 ? PIXELS : y > PIXELS - r * 1.3 ? -PIXELS : null]) {
        if (ox === null || oy === null) continue
        ctx.save()
        ctx.translate(x + ox, y + oy)
        ctx.fillStyle = 'rgba(8, 12, 6, 0.55)'
        ctx.beginPath()
        ctx.arc(r * 0.12, r * 0.14, r * 1.04, 0, Math.PI * 2)
        ctx.fill()
        ctx.rotate(turn)
        const leaf = () => {
          ctx.beginPath()
          ctx.moveTo(r * 0.12, 0)
          ctx.arc(0, 0, r, 0.16, Math.PI * 2 - 0.16) // round, with a notch
          ctx.closePath()
          ctx.fill()
        }
        ctx.fillStyle = color
        leaf()
        const light = ctx.createRadialGradient(-r * 0.3, r * 0.2, 0, -r * 0.3, r * 0.2, r)
        light.addColorStop(0, `rgba(226, 238, 228, ${shine})`)
        light.addColorStop(1, 'rgba(226, 238, 228, 0)')
        ctx.fillStyle = light
        leaf()
        ctx.restore()
      }
    }
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.anisotropy = 8
  return texture
}

/** Curled leaves and flowers standing a little above the water. */
function createRaisedLeaves([x0, x1, z0, z1], y, random, parts) {
  const pick = (list) => list[Math.floor(random() * list.length)]
  const count = Math.round((x1 - x0) * (z1 - z0) * RAISED)
  const add = (g, color) => {
    const c = new THREE.Color(color)
    parts.push(paint(g, () => c))
  }
  for (let i = 0; i < count; i++) {
    const r = 0.09 + random() * 0.07
    const [x, z] = [x0 + r + random() * (x1 - x0 - 2 * r), z0 + r + random() * (z1 - z0 - 2 * r)]
    const g = new THREE.CircleGeometry(r, 6, 0.2, Math.PI * 2 - 0.4).toNonIndexed()
    const p = g.attributes.position
    for (let k = 0; k < p.count; k++) if (Math.hypot(p.getX(k), p.getY(k)) > r / 2) p.setZ(k, r * 0.3) // cupped
    g.computeVertexNormals()
    g.deleteAttribute('uv')
    g.rotateX(-Math.PI / 2 + (random() - 0.5) * 0.7).rotateZ((random() - 0.5) * 0.7).rotateY(random() * 6.3)
      .translate(x, y + 0.03 + random() * 0.09, z)
    add(g, pick(random() < 0.12 ? FADED : GREENS))
  }
  for (let i = 0; i < count / 45; i++) {
    const [x, z] = [x0 + 0.3 + random() * (x1 - x0 - 0.6), z0 + 0.3 + random() * (z1 - z0 - 0.6)]
    const color = pick(PETALS)
    for (const [r, h] of [[0.09, 0.07], [0.05, 0.11]]) {
      const g = new THREE.CylinderGeometry(r, 0.02, h, 7, 1, true).toNonIndexed()
      g.deleteAttribute('uv')
      add(g.translate(x, y + 0.12 + h / 2, z), color)
    }
  }
}

function addRim(kit, [x0, x1, z0, z1], top, heightAt) {
  const { inside, outside, cap } = RIM
  const [ox0, ox1, oz0, oz1] = [x0 - outside, x1 + outside, z0 - outside, z1 + outside]
  const [ix0, ix1, iz0, iz1] = [x0 + inside, x1 - inside, z0 + inside, z1 - inside]
  let low = Infinity
  for (const x of [ox0, (ox0 + ox1) / 2, ox1]) for (const z of [oz0, oz1]) low = Math.min(low, heightAt(x, z))
  low -= 0.5
  const under = 0.05 // the wall stands back below the cap
  const gap = 0.012
  const wall = (a, b, c, d) => kit.box(a, b, low, top - cap, c, d, UNDER)
  wall(ox0 + under, ox1 - under, oz0 + under, iz0)
  wall(ox0 + under, ox1 - under, iz1, oz1 - under)
  wall(ox0 + under, ix0, iz0, iz1)
  wall(ix1, ox1 - under, iz0, iz1)
  // Cap in lengths of about 3 m, with a joint between them
  const pieces = Math.round((ox1 - ox0) / 3)
  for (let i = 0; i < pieces; i++) {
    const [a, b] = [i, i + 1].map((k) => ox0 + ((ox1 - ox0) * k) / pieces)
    for (const [c, d] of [[oz0, iz0], [iz1, oz1]]) kit.box(a + gap, b - gap, top - cap, top, c, d, CONCRETE)
  }
  for (const [c, d] of [[oz0, iz0], [iz1, oz1]]) {
    kit.box(ox0 + gap, ox1 - gap, top - cap, top - gap, c + gap, d - gap, JOINT)
  }
  for (const [a, b] of [[ox0, ix0], [ix1, ox1]]) kit.box(a, b, top - cap, top, iz0 + gap, iz1 - gap, CONCRETE)
  return [ix0, ix1, iz0, iz1]
}

export function createLilyPonds(heightAt) {
  const kit = createKit()
  const random = createRandom(5)
  const waters = []
  const raised = []
  for (const pond of [EAST, WEST]) {
    const [x0, x1, z0, z1] = pond
    let ground = -Infinity
    for (let x = x0; x <= x1; x += 1) for (let z = z0; z <= z1; z += 0.5) ground = Math.max(ground, heightAt(x, z))
    const top = ground + RIM.above
    const inner = addRim(kit, pond, top, heightAt)
    kit.floor(x0 - 0.3, x1 + 0.3, ...PATH, heightAt, '#c4beb2')

    const y = top - 0.13
    const [ix0, ix1, iz0, iz1] = inner
    const water = new THREE.PlaneGeometry(ix1 - ix0, iz1 - iz0).rotateX(-Math.PI / 2)
      .translate((ix0 + ix1) / 2, y, (iz0 + iz1) / 2)
    const { position, uv } = water.attributes
    for (let i = 0; i < position.count; i++) uv.setXY(i, position.getX(i) / TILE, position.getZ(i) / TILE)
    waters.push(water)
    createRaisedLeaves(inner, y, random, raised)
  }

  // Upright stone on the lawn
  const { x, z, width, depth, height } = STONE
  const y = heightAt(x, z)
  const block = (w, d, y0, y1, color) => kit.box(x - w / 2, x + w / 2, y + y0, y + y1, z - d / 2, z + d / 2, color)
  block(width + 0.16, depth + 0.16, -0.4, 0.06, '#8d8a84')
  block(width, depth, 0.06, height * 0.44, '#6c6b69')
  block(width - 0.06, depth - 0.06, height * 0.44, height - 0.07, '#5d5c5b')
  block(width, depth, height - 0.07, height, '#7a7977')

  const surface = new THREE.Mesh(mergeGeometries(waters), new THREE.MeshLambertMaterial({ map: createLeafPicture() }))
  const leaves = new THREE.Mesh(mergeGeometries(raised),
    new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }))
  leaves.name = 'lily-leaves'
  const group = new THREE.Group().add(kit.build('lily-ponds'), surface, leaves)
  return {
    group,
    update({ x, z }) {
      leaves.visible = [EAST, WEST].some(([x0, x1, z0, z1]) =>
        Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1)) < NEAR)
    },
  }
}
