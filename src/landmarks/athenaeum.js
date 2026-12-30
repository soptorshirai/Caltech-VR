import * as THREE from 'three'
import { createKit, fromStart } from './kit.js'
import { ATHENAEUM } from './plans.js'

const WALL = '#eeddd1'
const TILE = '#a4553c'
const FRAME = '#8d8178'
const BRICK = '#96604c'

/** North or south wing, with the open porch on its top floor at the west end. */
function addWing(kit, z0, z1, outside) {
  const [porch, x0, x1] = [303.6, 306.6, 351.3]
  const [parapet, eave] = [9.6, 12.4]
  kit.box(x0, x1, -2, eave, z0, z1, WALL).box(porch, x0, -2, parapet, z0, z1, WALL)
  kit.box(porch - 0.08, x0, parapet - 0.9, parapet - 0.75, z0 - 0.08, z1 + 0.08, '#dccabd')
  for (const z of [z0, z1 - 0.7]) kit.box(porch, porch + 0.7, parapet, eave, z, z + 0.7, WALL)
  for (let i = 1; i <= 3; i++) kit.column(porch + 0.4, z0 + ((z1 - z0) * i) / 4, parapet, eave, 0.17, WALL)
  kit.roof(302.8, 352.1, z0 - 0.8, z1 + 0.8, eave, 13.75, { hips: [5.5, 5.5], color: TILE })

  const long = outside < 0 ? kit.face([x1, z0], [x0, z0]) : kit.face([x0, z1], [x1, z1])
  long.windows({ from: 1, to: long.length - 1, count: 11, ys: [10.6], w: 1.1, h: 1.6, frame: FRAME })
  long.windows({ from: 1, to: long.length - 1, count: 11, ys: [4.2], w: 1.2, h: 2.5, frame: FRAME })
  kit.face([x1, z1], [x1, z0]).windows({ count: 3, ys: [2.9, 6.7, 10.6], h: 1.6, frame: FRAME })
  const lawn = kit.face([porch, z0], [porch, z1])
  lawn.window(lawn.length / 2, 4, 1, 1.2, { frame: FRAME })
  kit.face([x0, z0], [x0, z1]).windows({ from: 1, to: 10, count: 2, ys: [10.8], w: 1.2, h: 2, frame: FRAME })
}

export function createAthenaeum({ base }, heightAt) {
  const kit = createKit()
  const ground = (x, z) => heightAt(x, z) - base
  addWing(kit, 74, 85, -1)
  addWing(kit, 102.3, 113.4, 1)

  // Tall main hall across the east side
  kit.box(330.4, 344.8, -2, 15.1, 85, 102.3, WALL)
  kit.roof(329.6, 345.6, 83.8, 103.5, 15.1, 17, { axis: 'z', hips: [5, 5], color: TILE })
  kit.face([344.8, 102.3], [344.8, 85]).windows({ count: 5, ys: [11.6], w: 1.3, h: 2.6, frame: FRAME })
  kit.face([330.4, 85], [330.4, 102.3])
    .windows({ count: 5, ys: [3.4], w: 1.7, h: 3.2, frame: FRAME, skip: [2] })
    .door(8.65, ground(329.8, 93.65), 'wood', { step: false })
    .windows({ count: 5, ys: [11.6], w: 1.3, h: 2.2, frame: FRAME })

  // Entrance side: a low room with a sloping cover on posts
  kit.box(344.8, 349, -2, 7.4, 86, 101.4, WALL)
  kit.faces([[[344.8, 8.2, 85.6], [349.5, 7.2, 85.6], [349.5, 7.2, 101.8], [344.8, 8.2, 101.8]]], TILE)
  const cover = [[349, 6.4, 86.6], [355.2, 4.2, 86.6], [355.2, 4.2, 100.8], [349, 6.4, 100.8]]
  kit.faces([cover], '#e9e4d8').faces([cover], '#cfc8b8', [0, -1, 0])
  for (const [x, z] of ATHENAEUM.posts) kit.box(x - 0.08, x + 0.08, -1, 4.4, z - 0.08, z + 0.08, '#5a534b')
  kit.face([349, 101.4], [349, 86]).windows({ count: 5, ys: [2.6], w: 1.4, h: 2.6, frame: FRAME, skip: [2] })
    .door(7.7, ground(349.6, 93.7), 'wood')

  // Arcade facing the lawn, and the court behind it
  const { west } = ATHENAEUM
  const arches = { ...fromStart(west), y0: -1, y1: 7.8, color: WALL }
  kit.face([309.5, west.from], [309.5, west.to]).arcade(arches)
  kit.face([315.7, west.to], [315.7, west.from]).arcade(arches)
  kit.roof(309, 316.2, 84.9, 102.4, 7.8, 8.6, { axis: 'z', hips: [0, 0], color: TILE, wall: WALL })
  kit.floor(303, 330.4, 86, 101.3, ground, BRICK)

  // Lidar shows a shallow four-sided cover over the court, drawn here as a tent
  const [tx0, tx1, tz0, tz1] = [316.6, 328.6, 87.4, 99.6]
  const corners = [[tx0, tz0], [tx1, tz0], [tx1, tz1], [tx0, tz1]].map(([x, z]) => [x, 8.2, z])
  const sides = corners.map((c, i) => [c, corners[(i + 1) % 4], [322.6, 11.1, 93.5]])
  kit.faces(sides, '#f3f0e8').faces(sides, '#dcd7ca', [0, -1, 0])
  for (const [x, , z] of corners) kit.box(x - 0.06, x + 0.06, 0, 8.2, z - 0.06, z + 0.06, '#d8d4ca')

  // Single-story wing to the south
  kit.box(316.9, 326.7, -2, 7.5, 113.4, 127.3, WALL)
  kit.roof(316.2, 327.4, 113.4, 128, 7.5, 8.5, { axis: 'z', hips: [0, 4], color: TILE, wall: WALL })
  kit.face([316.9, 113.4], [316.9, 127.3]).windows({ count: 4, ys: [3], w: 1.3, h: 2.4, frame: FRAME })
  kit.face([326.7, 127.3], [326.7, 113.4]).windows({ count: 4, ys: [3], w: 1.3, h: 2.4, frame: FRAME })
  kit.face([316.9, 127.3], [326.7, 127.3]).windows({ count: 3, ys: [3], w: 1.3, h: 2.4, frame: FRAME })

  for (const [x, z] of [[318, 77.5], [340, 77.5], [318, 109.8], [340, 109.8]]) {
    kit.box(x - 0.55, x + 0.55, 12.5, 15.1, z - 0.4, z + 0.4, '#f4ece3')
    kit.roof(x - 0.7, x + 0.7, z - 0.55, z + 0.55, 15.1, 15.6, { hips: [0, 0], color: TILE, wall: '#f4ece3' })
  }

  // Terracotta urn beside the steps
  const urn = [[0.35, 0], [0.75, 0.5], [0.8, 0.85], [0.6, 1.25], [0.45, 1.35], [0.55, 1.45]]
  kit.add(new THREE.LatheGeometry(urn.map((p) => new THREE.Vector2(...p)), 14)
    .translate(307, ground(307, 99), 99), '#b5613f')
  for (const [x, z] of ATHENAEUM.shrubs) {
    kit.blob(x, ground(x, z) + 0.6, z, 1.1, 0.95, 1.1, '#47632f')
  }

  const mesh = kit.build('athenaeum')
  mesh.position.y = base
  return mesh
}
