// Measurements of the student Houses, except Fleming. No three.js here,
// because the data script uses them too.
//
// Rectangles are [west, east, north, south] in map meters, and heights are above
// the House's own ground level. Roof edges, ridges and flat roofs come from lidar.
// Openings, doors, arches and columns are estimates from photos.
import { arcadeOpenings, piers } from './shapes.js'

const DEEP = -5 // walls reach this far down, because the ground slopes

/** Parts of a rectangle left after removing another one, or null if they don't meet. */
function subtract([x0, x1, z0, z1], [a0, a1, b0, b1]) {
  if (a0 >= x1 || a1 <= x0 || b0 >= z1 || b1 <= z0) return null
  const [n, s] = [Math.max(z0, b0), Math.min(z1, b1)]
  return [[x0, x1, z0, b0], [x0, x1, b1, z1], [x0, a0, n, s], [a1, x1, n, s]]
    .filter(([p, q, r, t]) => q - p > 0.01 && t - r > 0.01)
}

/** Wall rectangle of a wing: inside its roof edge, except where it meets a neighbor. */
export function wallsOf({ roof: [x0, x1, z0, z1], axis, hips, under = 0.8 }) {
  const ends = hips.map((h) => (h ? under : 0))
  return axis === 'x'
    ? [x0 + ends[0], x1 - ends[1], z0 + under, z1 - under]
    : [x0 + under, x1 - under, z0 + ends[0], z1 - ends[1]]
}

/** Solid blocks [x0, x1, z0, z1, y0, y1] with the openings cut out. */
export function wallBlocks({ wings, flats = [], openings = [] }) {
  const blocks = [
    ...wings.map((w) => [...wallsOf(w), DEEP, w.eave]),
    ...flats.map((f) => [...f.at, DEEP, f.top]),
  ]
  return openings.reduce((list, [a0, a1, b0, b1, top]) => list.flatMap((b) => {
    const rest = subtract(b, [a0, a1, b0, b1])
    if (!rest || b[4] >= top) return [b]
    const over = [Math.max(b[0], a0), Math.min(b[1], a1), Math.max(b[2], b0), Math.min(b[3], b1)]
    const out = rest.map((r) => [...r, b[4], Math.min(b[5], top)])
    if (b[5] > top) out.push([...over, top, b[5]], ...rest.map((r) => [...r, top, b[5]]))
    return out
  }), blocks)
}

/** Where the columns of a plain colonnade stand. */
export const colonnadePoints = ({ axis, line, from, to, count }) =>
  Array.from({ length: count + 1 }, (_, i) => {
    const s = from + 0.2 + ((to - from - 0.4) * i) / count
    return axis === 'x' ? [s, line] : [line, s]
  })

/** An eight-sided tower is approximated by three overlapping rectangles. */
function towerBlocks({ at: [x0, x1, z0, z1], eave, sides }) {
  const [x, z, half] = [(x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2 - 0.6]
  if (!sides) return [[x0 + 0.5, x1 - 0.5, z0 + 0.5, z1 - 0.5, DEEP, eave]]
  return [[0.92, 0.38], [0.71, 0.71], [0.38, 0.92]]
    .map(([a, b]) => [x - half * a, x + half * a, z - half * b, z + half * b, DEEP, eave])
}

export function houseSolids(house) {
  const { arcades = [], colonnades = [], walks = [], towers = [], well, stage } = house
  const post = ([x, z], top) => [x - 0.2, x + 0.2, z - 0.2, z + 0.2, DEEP, top]
  return [
    ...wallBlocks(house),
    ...arcades.flatMap((a) => {
      const inner = a.line - a.out * 0.45
      const sides = [Math.min(a.line, inner), Math.max(a.line, inner)]
      const low = a.low ? arcadeOpenings(a).filter((_, i) => a.low.includes(i)).map(([s, e]) =>
        (a.axis === 'x' ? [s, e, ...sides, DEEP, a.lowTop] : [...sides, s, e, DEEP, a.lowTop])) : []
      return [...piers(a, a.axis, ...sides, DEEP, a.top), ...low]
    }),
    ...colonnades.flatMap((c) => colonnadePoints(c).map((p) => post(p, c.low))),
    ...walks.flatMap((w) => w.columns.map((p) => post(p, w.top))),
    ...towers.flatMap(towerBlocks),
    ...(well ? [[well[0] - 0.9, well[0] + 0.9, well[1] - 0.9, well[1] + 0.9, DEEP, 1.2]] : []),
    ...(stage ? [[...stage.slice(0, 3), stage[3] + 0.4, DEEP, stage[4]]] : []),
  ]
}

/** Roofs reach past the mapped outlines, so lidar hits on them could pass for trees. */
export const noTreeRects = ({ wings, flats = [], walks = [], towers = [] }) =>
  [...wings.map((w) => w.roof), ...[...flats, ...walks, ...towers].map((f) => f.at)]
    .map(([x0, x1, z0, z1]) => [x0 - 0.6, x1 + 0.6, z0 - 0.6, z1 + 0.6])

const wing = (roof, axis, eave, ridge, hips, more) => ({ roof, axis, eave, ridge, hips, ...more })
const line = (from, to, count, at) => Array.from({ length: count }, (_, i) => at(from + ((to - from) * i) / (count - 1)))

const DABNEY = {
  id: 'way/32735459', name: 'dabney-house', style: 'south',
  wings: [
    wing([166, 177, 144.6, 175.4], 'z', 10, 11.3, [0, 5]),
    wing([170, 200, 161, 174.3], 'x', 9, 10.4, [0, 0]),
    wing([195, 205.5, 144.6, 167.3], 'z', 11.6, 12.9, [0, 5]),
    wing([193, 205.5, 157, 167.3], 'x', 11.6, 12.9, [5, 0]),
    wing([195.6, 205.4, 167, 176.3], 'z', 10, 10.9, [0, 4]),
  ],
  openings: [
    [165, 178, 154.9, 157.5, 4.3], // from the lawn on the west; place is a guess
    [193.5, 197.6, 145.8, 156.6, 5.6], // porch behind the arches
  ],
  arcades: [{
    axis: 'z', line: 193.3, from: 145.8, to: 156.9, count: 5, open: 1.9, out: -1,
    spring: 4.1, top: 7.1, roof: [193.1, 196, 7.3, 7.9], trim: '#d8ccb6',
  }],
  doors: [[197.6, 148, 'w', 'glass'], [197.6, 151.2, 'w', 'glass'], [197.6, 154.4, 'w', 'glass'],
    [184, 161.8, 'n', 'wood'], [166.8, 170, 'w', 'wood']],
  portals: [[166.8, 156.2, 'w', 2.6, 4.3], [176.2, 156.2, 'e', 2.6, 4.3]],
  floors: [[176, 197.5, 145.4, 161.8], [166.8, 176.2, 154.9, 157.5]],
  chimneys: [[171.5, 150, 12.6], [186, 167, 11.8], [200.4, 171, 12.3]],
}

const RICKETTS = {
  id: 'relation/10130305', name: 'ricketts-house', style: 'south',
  wings: [
    wing([231, 241.5, 103.7, 136], 'z', 8.3, 9.25, [4, 0]),
    wing([231, 241.7, 134.6, 146.4], 'z', 10, 11, [4, 0]),
    wing([237, 264, 107.8, 119.4], 'x', 7.5, 8.65, [0, 0]),
    wing([256.6, 268, 104.3, 138], 'z', 7.4, 8.7, [5, 0]),
    wing([240, 264, 134.7, 146], 'x', 7.6, 8.5, [0, 0]),
    wing([262, 274.5, 134.7, 146.4], 'z', 8.3, 9.6, [5, 0]),
    // The range on arches that joins Fleming. It is missing from OpenStreetMap.
    wing([205.8, 233, 104.4, 112.8], 'x', 7.6, 8.4, [0, 0]),
  ],
  openings: [
    [205.8, 231.6, 104, 113, 4.3], // open ground floor on arches
    [231, 241.4, 104.9, 107.7, 3.2], [234.9, 237.5, 104, 105.5, 3.2], // entrance hall
    [256.5, 268, 105.1, 107.7, 3.2],
    [266.5, 275, 134.8, 137.7, 3.2],
    [240.7, 243.5, 108, 119.2, 3.2], // into the court; place from a 1933 photo
  ],
  arcades: [
    { axis: 'x', line: 105.2, from: 205.8, to: 231.8, count: 8, open: 2.7, out: -1, spring: 2.55, top: 4.4 },
    { axis: 'x', line: 112, from: 205.8, to: 231.8, count: 8, open: 2.7, out: 1, spring: 2.55, top: 4.4 },
    {
      axis: 'z', line: 243.9, from: 118.6, to: 133.4, count: 5, open: 2.45, out: 1, low: [1, 2, 3], lowTop: 0.9,
      spring: 2.45, top: 5, roof: [244.1, 240.6, 5.2, 5.9], trim: '#9a3a2e',
    },
  ],
  colonnades: [
    { axis: 'x', line: 133.4, from: 244, to: 257, count: 5, low: 3.3, roof: [133, 135.6, 3.4, 3.9] },
    { axis: 'x', line: 105.9, from: 241.9, to: 256.8, count: 7, low: 3.3, roof: [105.5, 108.7, 3.4, 4] },
  ],
  doors: [[240.7, 126, 'e', 'glass'], [240.7, 123, 'e', 'glass'], [240.7, 129, 'e', 'glass'],
    [257.4, 123, 'w', 'wood'], [249, 108.6, 'n', 'wood'], [267.2, 122, 'e', 'wood']],
  portals: [[236.2, 104.5, 'n', 2.6, 3.2]],
  floors: [[241, 257.4, 118.6, 135.5], [205.8, 231.8, 104.6, 112.6], [231, 268, 104.6, 107.9], [241, 243.6, 107.9, 118.7]],
  well: [252, 125.5],
  chimneys: [[238.5, 137, 12.3], [262.4, 112, 10], [251, 113.7, 9.9]],
}

const BLACKER = {
  id: 'way/32735471', name: 'blacker-house', style: 'south',
  wings: [
    wing([231, 241.7, 146.4, 160], 'z', 10.6, 12, [0, 0]),
    wing([231.5, 244, 157, 167.3], 'x', 10.6, 12, [0, 5]),
    wing([231.5, 241.3, 167, 176.5], 'z', 8.8, 10, [0, 4]),
    wing([205.5, 232.5, 156, 168], 'x', 11.8, 13.3, [0, 0]),
    wing([240, 264, 161, 174.3], 'x', 7.8, 9.35, [0, 0]),
    wing([262, 274, 146.4, 175.5], 'z', 8.9, 10, [0, 5]),
  ],
  openings: [[262, 275, 150.4, 153.2, 3.4]], // street door lined up with the lounge arches, from a 1952 photo
  doors: [[250, 161.8, 'n', 'wood'], [273.2, 168, 'e', 'wood'], [236, 175.7, 's', 'wood'], [216, 167.2, 's', 'wood']],
  portals: [[273.2, 151.8, 'e', 2.8, 3.4, 'BLACKER HOUSE'], [262.8, 151.8, 'w', 2.8, 3.4]],
  twinArches: [[240.9, 149.2, 'e'], [240.9, 154, 'e']],
  balcony: [273.2, 151.8, 'e', 6.5, 4.6],
  floors: [[240.8, 262.9, 145.2, 161.9], [262.8, 273.2, 150.4, 153.2]],
  chimneys: [[236.2, 151, 13.4], [252, 167, 10.7], [268, 160, 11.4]],
}

const LLOYD = {
  id: 'way/32735342', name: 'lloyd-house', style: 'north',
  wings: [
    wing([216.5, 232, 44, 84], 'z', 5.6, 7.1, [6, 6], { under: 1.2 }),
    wing([216.5, 254.5, 68.7, 84], 'x', 5.6, 7.1, [6, 6], { under: 1.2 }),
  ],
  flats: [{ at: [211.4, 226.1, 24.8, 48.6], top: 4.45, glass: ['w', 'e'] }],
  walks: [
    { at: [200, 231, 81.2, 86], top: 3.2, columns: line(202, 229, 7, (x) => [x, 85.4]) },
    { at: [254.5, 258, 57, 77], top: 3.2, columns: line(58.5, 75.5, 4, (z) => [257.4, z]) },
  ],
  doors: [[217.7, 60, 'w', 'glass'], [236, 82.8, 's', 'glass'], [230.8, 56, 'e', 'glass'], [211.4, 45.5, 'w', 'glass']],
  checker: [200.2, 27.4, 6, 8, 1.2],
  stage: [198.8, 210.2, 25, 27.2, 0.6],
  floors: [[197.6, 211.4, 25, 44, 'concrete']],
}

const PAGE = {
  id: 'way/32735362', name: 'page-house', style: 'north',
  wings: [
    wing([159, 197, 43.6, 59], 'x', 5.9, 7.4, [6, 6], { under: 1.2 }),
    wing([159, 174.5, 36.6, 59], 'z', 5.9, 7.4, [6, 6], { under: 1.2 }),
    wing([181.6, 197, 43.6, 84], 'z', 5.9, 7.4, [6, 6], { under: 1.2 }),
  ],
  flats: [{ at: [181.8, 197.2, 24.8, 45], top: 4.75, glass: ['w', 'e'] }],
  walks: [
    { at: [186.5, 200, 83, 86], top: 3.5, columns: line(188, 198.6, 3, (x) => [x, 85.4]) },
    { at: [174.6, 181.7, 39.5, 43.6], top: 3.4, columns: [[175.4, 40], [180.8, 40]] },
    { at: [173.5, 181, 20, 25.3], top: 3.2, columns: [[174.4, 24.8], [180, 24.8]] },
  ],
  doors: [[160.2, 48, 'w', 'glass'], [190, 82.8, 's', 'glass'], [195.8, 66, 'e', 'glass'], [170, 57.8, 's', 'glass']],
  floors: [[160.5, 181.8, 25.6, 37.6, 'concrete'], [174, 181.8, 37.6, 44.6, 'concrete']],
}

const VENERABLE = {
  id: 'way/32735305', name: 'venerable-house', style: 'north',
  wings: [
    wing([241.2, 257, 10, 47], 'z', 5.7, 7.45, [6, 6], { under: 1.2 }),
    wing([241.2, 276, 31.5, 47], 'x', 5.7, 7.3, [6, 6], { under: 1.2 }),
    wing([260.5, 276, 31.5, 62.5], 'z', 5.7, 7.45, [6, 6], { under: 1.2 }),
  ],
  flats: [{ at: [226.3, 243, 10, 27.2], top: 4.7, glass: ['s', 'n'] }],
  walks: [
    { at: [253, 261, 57, 61], top: 3.4, columns: [[253.8, 57.6], [253.8, 60.4]] },
    { at: [226.5, 232, 42, 45], top: 2.6, columns: [[231.4, 42.5]] },
  ],
  doors: [[255.8, 20, 'e', 'glass'], [274.8, 46.5, 'e', 'glass'], [252, 45.8, 's', 'glass'], [242.4, 36, 'w', 'glass']],
  floors: [[226.3, 242, 27.2, 44, 'concrete']],
}

const AVERY = {
  id: 'relation/364262', name: 'avery-house', style: 'avery',
  wings: [
    wing([133, 166, -341, -328], 'x', 7.2, 8.6, [5, 5]),
    wing([133, 147, -341, -320], 'z', 7.2, 8.8, [5, 5]),
    wing([162, 203.4, -333.5, -320], 'x', 7.1, 8.5, [5, 5]),
    wing([189.5, 203.4, -335.3, -316.4], 'z', 7.2, 8.8, [5, 5]),
    wing([140.5, 161.6, -309.3, -299], 'x', 7.1, 8.1, [0, 4]),
    wing([133, 145.4, -297.5, -276.7], 'z', 6.6, 9.1, [0, 0]),
    wing([189.5, 202.6, -312, -276.2], 'z', 7.1, 8.5, [5, 5]),
    wing([173, 202.6, -289.6, -276.2], 'x', 7.4, 8.6, [5, 5]),
    wing([173, 181.4, -296.6, -276.2], 'z', 7.4, 8.4, [4, 4]),
  ],
  flats: [
    { at: [133.6, 146.4, -321, -297.4], top: 3.4 },
    { at: [190.6, 198.4, -317.5, -311], top: 6.6 },
    { at: [174, 201.5, -278, -273.6], top: 3.9 },
  ],
  towers: [
    { at: [162.4, 167.8, -321.9, -316.6], eave: 10.6, top: 11.6, open: 8.4 },
    { at: [198.8, 204.9, -277.8, -271.6], eave: 9.1, top: 10 },
    { at: [140.6, 150.4, -303.6, -293.8], eave: 10.4, top: 11.5, sides: 8 },
  ],
  openings: [[189, 204, -315.6, -312.8, 3], [143, 199, -277.5, -273.5, 2.9]],
  arcades: [
    { axis: 'x', line: -272.8, from: 143, to: 199, count: 11, open: 3.2, out: 1, spring: 0.6, top: 4.2 },
    { axis: 'x', line: -277.2, from: 145.6, to: 173.2, count: 6, open: 3.1, out: -1, spring: 0.6, top: 3.9 },
  ],
  walks: [
    { at: [143, 199, -277.2, -273.2], top: 3.8, columns: [] },
    { at: [150.4, 173.6, -299.8, -296.4], top: 3.1, columns: line(152, 172.8, 7, (x) => [x, -296.9]), tile: true },
    { at: [170, 173.6, -296.4, -282.5], top: 3.1, columns: line(-293, -283.2, 4, (z) => [170.5, z]), tile: true },
    { at: [144.6, 147.8, -293.6, -277.2], top: 3.1, columns: line(-291.5, -279, 5, (z) => [147.2, z]), tile: true },
    { at: [146.6, 162.4, -328.6, -326.2], top: 3.4, columns: line(148, 161, 5, (x) => [x, -326.7]), tile: true },
    { at: [168, 189.6, -320.6, -318.4], top: 3.5, columns: line(169.5, 188.5, 6, (x) => [x, -318.9]), tile: true },
  ],
  doors: [[155, -328.8, 's', 'wood'], [178, -320.8, 's', 'wood'], [152, -299.8, 's', 'glass'], [173.8, -289, 'w', 'wood'],
    [190.3, -300, 'w', 'wood'], [201.8, -294, 'e', 'wood'], [144.6, -286, 'e', 'wood'], [180, -332.7, 'n', 'wood']],
  floors: [[143, 199, -277.4, -272.8], [147.8, 173, -285, -277.4], [150.4, 173.6, -299.8, -296.4]],
  chimneys: [[150, -334.6, 10], [185, -326.8, 9.9], [195.8, -296, 9.9]],
}

export const HOUSES = [DABNEY, RICKETTS, BLACKER, LLOYD, PAGE, VENERABLE, AVERY]
