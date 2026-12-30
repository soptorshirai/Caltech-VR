// Ground plans of the detailed landmarks. No three.js here, because the data
// script reads this file too: it swaps the OpenStreetMap outline for these
// solids, clears wrongly detected trees, and paves the ground.

import { HOUSES, houseSolids, noTreeRects } from './houses.js'
import { blocks, piers, rect } from './shapes.js'

const circle = (cx, cz, r, sides) =>
  Array.from({ length: sides }, (_, i) => {
    const a = (i / sides) * 2 * Math.PI
    return [cx + Math.sin(a) * r, cz + Math.cos(a) * r].map((v) => Math.round(v * 100) / 100)
  })

// Heights are above the building's ground level. Angle 0 is south.
export const BECKMAN = {
  x: -21.31, // center, from fitting a cone to the lidar roof (within 2.4 cm)
  z: -165.42,
  apex: 17.89, // lidar
  slope: 0.33, // lidar
  rimTop: 10, // lidar
  rimRadius: 25.15, // lidar
  openings: 64, // lidar: half-round cutouts in the rim
  columns: 32, // from column spacing in photos
  columnRadius: 21.5, // lidar and photos
  wallRadius: 18.6, // estimate: lidar sees floor in to about 18.5 m
  ceiling: 9.6, // estimate
  discs: { offset: 20.1, radius: 3.6, top: 0.5 }, // lidar
}

function beckmanSolids(base) {
  const b = BECKMAN
  const solid = (ring, y0, y1) => ({ y0: base + y0, y1: base + y1, polygons: [[ring]] })
  const solids = [
    solid(circle(b.x, b.z, b.wallRadius, 64), -1, 13),
    solid(circle(b.x, b.z, b.rimRadius, 64), b.ceiling, b.rimTop + 0.3),
  ]
  for (let i = 0; i < b.columns; i++) {
    const a = ((i + 0.5) / b.columns) * 2 * Math.PI
    const x = b.x + Math.sin(a) * b.columnRadius
    const z = b.z + Math.cos(a) * b.columnRadius
    solids.push(solid(circle(x, z, 0.35, 6), -1, b.ceiling))
  }
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const { offset, radius, top } = b.discs
      solids.push(solid(circle(b.x + sx * offset, b.z + sz * offset, radius, 20), -1, top))
    }
  }
  return solids
}

// Outlines and heights below were read from lidar unless marked as estimates.
// Arch counts and sizes are estimates from photos.
export const HALL = {
  planters: [84, 89, 92.2, 95.4, 100.4].map((z) => [-93.6, z]), // estimate
  tower: [-87.6, -63.9, 81.3, 103.2],
  core: [-85.5, -65.6, 85, 98.8], // estimate: the recessed ground floor
  pavilion: { x: -52.6, z: 91.9, radius: 7.4, top: 5 },
}
export const ATHENAEUM = {
  west: { from: 85.2, to: 102, count: 5, open: 2.5, spring: 4.7 },
  posts: [87, 93.7, 100.4].map((z) => [354.6, z]), // estimate
  shrubs: [[302, 87.5], [302.2, 100], [308, 86.6], [308, 101]], // estimate
}
export const INSTITUTE = {
  arches: { from: -180, to: -152, count: 5, open: 4, spring: 1.6 },
  floor: -1.2,
}
export const KERCKHOFF = {
  south: { from: -214.9, to: -103.6, count: 28, open: 2.9, spring: 2.1 },
  link: { from: -102.6, to: -47, count: 14, open: 2.9, spring: 2.6 },
  dome: { x: -218.5, z: 76.3, half: 3.6 },
}
export const CAHILL = {
  // Upper floors, going around from the northwest corner
  outline: [
    [-124.6, 221.8], [-106, 222], [-105.4, 222.8], [-78, 223.4], [-77, 222.4], [-51.4, 220.6],
    [-54.4, 258.8], [-77, 257.4], [-78, 256.6], [-100, 256.6], [-118, 257.4], [-125.1, 257.8],
  ],
  ground: [-121, -58, 226, 254],
  lift: 3.2,
  columns: [225, 232, 239, 246, 253].map((z) => [-55.6, z]), // estimate
}

export const HAMEETMAN = {
  north: [115.5, 133.5, 25.3, 52.5],
  south: [115.2, 149, 52.5, 67.7],
  ceiling: 3.9, northTop: 9.4, southTop: 11.5,
  store: 130, // where the shop ends and the open passage starts; estimate
  piers: [[53, 57], [62.7, 67.7]], // estimate
  portal: [127.4, 130.5, 23.8, 25.3], // the Red Door; estimate from photos
  stair: [113.8, 122.4, 23.1, 25.3],
  eastDoor: [133.5, 50.5], westDoor: [113.5, 51.5], // both marked in OpenStreetMap
  // Trees on the patio, from lidar. The paving leaves room for them.
  planters: [[135.8, 29.2], [142.8, 30.7], [138.9, 36.5], [135.5, 41.5], [142, 48.9]],
  tables: [[138.6, 27.2], [137.2, 33.2], [140.5, 33.6], [142.6, 36.6], [139.6, 41], [136.6, 45.2], [139.4, 46]], // estimate
}

function hameetmanSolids(base) {
  const { north, south, ceiling, northTop, southTop, store, piers, portal, stair, tables } = HAMEETMAN
  const [x0, x1, z0, z1] = portal
  return blocks(base, [
    [...north, -2, ceiling], [113.5, north[0], 44.6, south[2], -2, ceiling], [...stair, -2, ceiling],
    [south[0], store, south[2], south[3], -2, ceiling],
    ...piers.map(([a, b]) => [145, south[1], a, b, -2, ceiling]),
    [x0, x0 + 0.32, z0, z1, -2, 3.3], [x1 - 0.32, x1, z0, z1, -2, 3.3],
    ...tables.map(([x, z]) => [x - 1.1, x + 1.1, z - 1.1, z + 1.1, -2, 1.3]),
    [...north, ceiling, northTop], [...south, ceiling, southTop],
  ])
}

function hallSolids(base) {
  const [x0, x1, z0, z1] = HALL.tower
  const { x, z, radius, top } = HALL.pavilion
  const legs = HALL.planters.map(([px, pz]) => [px - 0.7, px + 0.7, pz - 0.7, pz + 0.7, -2, 1.1])
  for (const cx of [x0, -79.7, -71.8, x1 - 0.8]) {
    for (const cz of [z0, z1 - 0.8]) legs.push([cx, cx + 0.8, cz, cz + 0.8, -2, 4.3])
  }
  return [
    ...blocks(base, [
      [...HALL.core, -2, 4.3], ...legs, [x0, x1, z0, z1, 4.3, 40.5],
      [-92, x0, 88, 96.4, -2, 44.2], [x1, -61.4, 88.4, 96.4, -2, 44.2], [-64, -58, 88.6, 95.2, -2, 4],
    ]),
    { y0: base - 2, y1: base + top, polygons: [[circle(x, z, radius, 20)]] },
  ]
}

function athenaeumSolids(base) {
  const a = ATHENAEUM.west
  return blocks(base, [
    [303.6, 351.3, 74, 85, -2, 13], [303.6, 351.3, 102.3, 113.4, -2, 13],
    [330.4, 344.8, 85, 102.3, -2, 16], [344.8, 349, 86, 101.4, -2, 7.6],
    [316.9, 326.7, 113.4, 127.3, -2, 8],
    ...ATHENAEUM.posts.map(([x, z]) => [x - 0.15, x + 0.15, z - 0.15, z + 0.15, -2, 5]),
    [306.3, 307.7, 98.3, 99.7, -2, 3],
    ...ATHENAEUM.shrubs.map(([x, z]) => [x - 1, x + 1, z - 1, z + 1, -2, 3]),
    ...piers(a, 'z', 309.5, 310.1, -2, 7.7), ...piers(a, 'z', 315.1, 315.7, -2, 7.7),
    [309.3, 316, 85.2, 102, 6, 8],
  ])
}

function instituteSolids(base) {
  const a = INSTITUTE.arches
  const wings = [[-157, -141.8], [-119.4, -104.4]].flatMap(([x0, x1]) => [
    [x0, x1, -202, a.from, -3, 13], [x0, x1, a.to, -130.6, -3, 13],
    ...piers(a, 'z', x0, x0 + 0.8, -3, 4), ...piers(a, 'z', x1 - 0.8, x1, -3, 4),
    [x0, x1, a.from, a.to, 3.9, 15.7],
  ])
  const corner = (points) => ({ y0: base - 3, y1: base + 12.6, polygons: [[points]] })
  return [
    ...blocks(base, [
      ...wings, [-141.8, -119.4, -202, -178.6, -3, 12.6], [-141.8, -119.4, -153.8, -130.6, -3, 12.6],
      [-99.7, -60.6, -170.2, -169.7, -3, -0.7], [-99.7, -60.6, -162.9, -162.4, -3, -0.7],
      [-99.7, -99.2, -170.2, -162.4, -3, -0.7], [-61.1, -60.6, -170.2, -162.4, -3, -0.7],
    ]),
    corner([[-141.8, -178.6], [-138.7, -178.6], [-141.8, -175.5]]),
    corner([[-119.4, -178.6], [-123.6, -178.6], [-119.4, -174.4]]),
    corner([[-141.8, -153.8], [-139.1, -153.8], [-141.8, -156.5]]),
    corner([[-119.4, -153.8], [-123.5, -153.8], [-119.4, -157.9]]),
    { y0: base - 3, y1: base + 0.2, polygons: [[circle(-130.6, -166.5, 1.9, 16)]] },
  ]
}

function flemingSolids(base) {
  const list = [
    [161.5, 172.5, 108, 144.6, -3, 7.5], [172.5, 182.7, 108, 118.8, -3, 7.5], [185.3, 195.5, 108, 118.8, -3, 7.5], [182.7, 185.3, 108, 118.8, 3, 7.5],
    [172.5, 195.5, 134.5, 144.6, -3, 7.5], [195.5, 205.8, 107.6, 144.6, -3, 9],
    [168.4, 179, 104.3, 108, 3.3, 7.5], [195.5, 205.8, 103.6, 107.6, 3.3, 8.3],
    [195.5, 205.8, 103.6, 104, -3, 3.3], [179, 195.5, 105.4, 108, 3.4, 4],
  ]
  for (let i = 0; i <= 6; i++) list.push([182 + i * 2.1, 182.4 + i * 2.1, 105.6, 106, -3, 3.4])
  for (const x of [168.6, 172.1, 175.5, 178.6]) list.push([x - 0.2, x + 0.2, 104.3, 104.8, -3, 3.3])
  const column = (x, z) => list.push([x - 0.2, x + 0.2, z - 0.2, z + 0.2, -3, 3.8])
  for (let i = 0; i < 6; i++) column(174.5 + i * 3.6, 131.8)
  for (let i = 0; i < 4; i++) column(192.8, 120.5 + i * 3.7)
  return blocks(base, list)
}

function kerckhoffSolids(base) {
  const { south, link, dome: d } = KERCKHOFF
  const h = d.half
  const corners = [-1, 1].flatMap((sx) => [-1, 1].map((sz) => {
    const [x, z] = [d.x + sx * (h - 0.8), d.z + sz * (h - 0.8)]
    return [x - 0.8, x + 0.8, z - 0.8, z + 0.8, -2, 5.5]
  }))
  return blocks(base, [
    [-212, -109.6, 56.2, 73.7, -2, 14.1], [-109.6, -104.6, 60.2, 73.7, -2, 15.9],
    [-109.6, -104.6, 56.2, 60.2, 3.3, 15.9], [-142, -129, 48.1, 56.2, -2, 15.2],
    ...piers(south, 'x', 78.1, 78.7, -2, 4.6), [south.from, south.to, 73.7, 78.7, 3.7, 4.7],
    ...piers(link, 'x', 61.1, 61.7, -2, 5), [link.from, link.to, 57, 61.7, 4.2, 5.2],
    ...corners, [d.x - h, d.x + h, d.z - h, d.z + h, 5, 7.8],
  ])
}

function cahillSolids(base) {
  const [x0, x1, z0, z1] = CAHILL.ground
  return [
    ...blocks(base, [
      [x0, x1, z0, z1, -3, CAHILL.lift],
      ...CAHILL.columns.map(([x, z]) => [x - 0.35, x + 0.35, z - 0.35, z + 0.35, -3, CAHILL.lift]),
    ]),
    { y0: base + CAHILL.lift, y1: base + 12.4, polygons: [[CAHILL.outline]] },
  ]
}

/** Keyed by OpenStreetMap id. */
export const LANDMARK_PLANS = {
  'way/30086742': {
    landmark: 'beckman-auditorium',
    height: BECKMAN.apex,
    solids: beckmanSolids,
    paved: [circle(BECKMAN.x, BECKMAN.z, 25.6, 64)],
    noTrees: [circle(BECKMAN.x, BECKMAN.z, 27.5, 64)],
  },
  'way/44635068': {
    landmark: 'caltech-hall', height: 44.2, solids: hallSolids,
    paved: [rect(-93, -62, 79.5, 105)], noTrees: [rect(-93, -44, 80, 104.5)],
  },
  'relation/364267': {
    landmark: 'athenaeum', height: 17, solids: athenaeumSolids,
    paved: [rect(309, 330.4, 85, 102.3)], noTrees: [rect(302.5, 355.5, 73, 114.5), rect(316, 328, 114, 128)],
  },
  'relation/333928': {
    landmark: 'beckman-institute', height: 17.2, solids: instituteSolids,
    paved: [rect(-158, -104, -181, -151), rect(-101, -59.4, -171.2, -161.4)], noTrees: [rect(-158, -103.5, -202.5, -179), rect(-158, -103.5, -153.5, -130)],
  },
  'relation/10129302': {
    landmark: 'fleming-house', height: 11.3, solids: flemingSolids,
    paved: [rect(167, 206, 103.5, 108)], noTrees: [rect(167, 206.5, 103, 108)],
  },
  'way/44635015': {
    landmark: 'kerckhoff', height: 15.9, solids: kerckhoffSolids,
    paved: [rect(-222.2, -103.5, 72.6, 78.8), rect(-110, -47, 56.8, 61.8)],
    noTrees: [rect(-222.5, -103.4, 72, 79.2), rect(-103.5, -46.8, 56.5, 62)],
  },
  'way/726013375': {
    landmark: 'hameetman-center', height: 11.5, solids: hameetmanSolids,
    paved: [
      [rect(133.5, 144.5, 24, 52.5), ...HAMEETMAN.planters.map(([x, z]) => rect(x - 0.9, x + 0.9, z - 0.9, z + 0.9))],
      rect(122.5, 133.5, 21.5, 25.4), rect(133.4, 144.5, 21.5, 24.1), rect(130, 145, 52.4, 70.5), rect(118, 145, 67.7, 71.5),
    ],
    noTrees: [rect(113, 149.5, 22.8, 25.5), rect(113, 149.5, 52.4, 68.2)],
  },
  'way/44634973': {
    landmark: 'cahill-center', height: 17.2, solids: cahillSolids,
    paved: [rect(-124, -53, 222.5, 257)], noTrees: [rect(-125.5, -51, 220.3, 259)],
  },
}

for (const house of HOUSES) {
  LANDMARK_PLANS[house.id] = {
    landmark: house.name,
    height: Math.max(...house.wings.map((w) => w.ridge)),
    solids: (base) => blocks(base, houseSolids(house)),
    paved: [],
    noTrees: noTreeRects(house).map((r) => rect(...r)),
  }
}
