import * as THREE from 'three'
import { colonnadePoints, wallBlocks, wallsOf } from './houses.js'
import { createKit, createLettering } from './kit.js'
import { arcadeOpenings } from './shapes.js'

const STYLES = {
  south: { wall: '#f0e6d6', trim: '#d3c9b6', tile: '#a5563d', floor: '#96584a', frame: '#b9b2a2', w: 1.05, h: 1.6, storey: 3.2 },
  north: { wall: '#e6d6b8', trim: '#a9a294', tile: '#8a5a45', floor: '#b9b4a8', frame: '#968f80', w: 1.6, h: 1.25, storey: 2.9 },
  avery: { wall: '#f1ede4', trim: '#d9d2c4', tile: '#a14e3c', floor: '#97594b', frame: '#8f8a80', w: 1.1, h: 1.5, storey: 3.2 },
}
const CONCRETE = '#bdb8ac'
const AGGREGATE = '#b3a992'
const GLASS = '#3a4a52'
const METAL = '#33302c'
const STONE = '#d5ccba'
const SOFFIT = '#5b4334'

/** A wall seen from outside, given a point on it and the side it faces. */
const SIDES = {
  n: { out: [0, -1], along: [-1, 0] }, s: { out: [0, 1], along: [1, 0] },
  e: { out: [1, 0], along: [0, -1] }, w: { out: [-1, 0], along: [0, 1] },
}
const faceAt = (kit, x, z, side) => {
  const [ax, az] = SIDES[side].along
  return kit.face([x, z], [x + ax, z + az])
}

function addWindows(kit, house, style, walls, ground) {
  const { wings, doors = [], openings = [], arcades = [], colonnades = [], walks = [], towers = [] } = house
  const within = (p, [x0, x1, z0, z1], margin = 0) =>
    p[0] > x0 - margin && p[0] < x1 + margin && p[1] > z0 - margin && p[1] < z1 + margin
  const covers = [
    ...walks.map((w) => ({ at: w.at, y: w.top - 0.2 })),
    ...[...arcades.filter((a) => a.roof), ...colonnades].map((a) => {
      const [p, q] = [Math.min(a.roof[0], a.roof[1]), Math.max(a.roof[0], a.roof[1])]
      return { at: a.axis === 'x' ? [a.from, a.to, p, q] : [p, q, a.from, a.to], y: (a.roof[2] + a.roof[3]) / 2 }
    }),
  ]
  const blocked = (p, out, y) => {
    const front = (d, s = 0) => [p[0] + out[0] * d + out[1] * s, p[1] + out[1] * d + out[0] * s]
    const half = style.h / 2 + 0.2
    // Other walls in front, at either edge of the window
    for (const s of [-0.7, 0, 0.7]) {
      const q = front(0.35, s)
      if (walls.some((b) => within(q, b) && b[4] < y + half && b[5] > y - half)) return true
      if (towers.some((t) => within(q, t.at))) return true
    }
    if (openings.some((o) => within(p, o, 0.8) && y - half < o[4] + 0.2)) return true
    if (covers.some((c) => within(front(0.8), c.at) && Math.abs(c.y - y) < half + 0.35)) return true
    return doors.some(([x, z]) => Math.hypot(x - p[0], z - p[1]) < 2.1 && y - half < ground(...front(0.6)) + 3)
      || (house.twinArches ?? []).some(([x, z]) => Math.hypot(x - p[0], z - p[1]) < 2.8 && y < 5.4)
      || (house.portals ?? []).some(([x, z]) => Math.hypot(x - p[0], z - p[1]) < 2.4 && y - half < ground(...front(0.6)) + 4)
  }
  for (const w of wings) {
    const [x0, x1, z0, z1] = wallsOf(w)
    for (const [side, a, b] of [
      ['n', [x1, z0], [x0, z0]], ['s', [x0, z1], [x1, z1]], ['e', [x1, z1], [x1, z0]], ['w', [x0, z0], [x0, z1]],
    ]) {
      const face = kit.face(a, b)
      const count = Math.max(1, Math.round(face.length / 3.3))
      const { out, along } = SIDES[side]
      for (let i = 0; i < count; i++) {
        const s = (face.length * (i + 0.5)) / count
        const p = [a[0] + along[0] * s, a[1] + along[1] * s]
        const low = ground(p[0] + out[0] * 0.6, p[1] + out[1] * 0.6)
        for (let y = w.eave - 0.55 - style.h / 2; y - style.h / 2 > low + 0.55; y -= style.storey) {
          if (blocked(p, out, y)) continue
          face.panel(s, y, style.w + 0.45, style.h + 0.45, style.trim, 0.03)
          face.window(s, y, style.w, style.h, { frame: style.frame })
        }
      }
    }
  }
}

/** Raised band that follows a round arch. */
function addArchBand(face, [s, e], spring, width, color) {
  const [middle, r] = [(s + e) / 2, (e - s) / 2]
  const shape = new THREE.Shape()
  shape.absarc(0, 0, r + width, 0, Math.PI, false)
  shape.absarc(0, 0, r, Math.PI, 0, true)
  face.place(new THREE.ExtrudeGeometry(shape, { depth: 0.1, bevelEnabled: false, curveSegments: 6 })
    .translate(middle, spring, 0), color)
}

/** Sloping tile roof against a wall: `roof` is [outer line, inner line, outer height, inner height]. */
function addLeanRoof(kit, { axis, from, to, roof: [outer, inner, low, high] }, tile) {
  const at = (s, y, d) => (axis === 'x' ? [s, y, d] : [d, y, s])
  const top = [at(from, low, outer), at(to, low, outer), at(to, high, inner), at(from, high, inner)]
  kit.faces([top], tile).faces([top.map(([x, y, z]) => [x, y - 0.12, z])], SOFFIT, [0, -1, 0])
  const edge = [at(from, low, outer), at(to, low, outer), at(to, low - 0.12, outer), at(from, low - 0.12, outer)]
  const out = Math.sign(outer - inner)
  kit.faces([edge], tile, axis === 'x' ? [0, 0, out] : [out, 0, 0])
}

function addArcade(kit, a, style, ground) {
  const { axis, line, from, to, out, spring, top, trim } = a
  const side = axis === 'x' ? (out > 0 ? 's' : 'n') : (out > 0 ? 'e' : 'w')
  const [ax, az] = SIDES[side].along
  const forward = ax + az > 0
  const start = forward ? from : to
  const point = (s) => (axis === 'x' ? [s, line] : [line, s])
  const face = kit.face(point(start), point(forward ? to : from))
  const plan = { from: 0, to: to - from, count: a.count, open: a.open }
  face.arcade({ ...plan, spring, y0: spring - 0.05, y1: top, depth: 0.45, color: style.wall })
  const openings = arcadeOpenings(plan)
  if (trim) {
    for (const o of openings) addArchBand(face, o, spring, 0.3, trim)
    for (let i = 1; i < openings.length; i++) {
      const s = (openings[i - 1][1] + openings[i][0]) / 2
      face.place(new THREE.CylinderGeometry(0.28, 0.28, 0.12, 12).rotateX(Math.PI / 2)
        .translate(s, spring + a.open / 2 + 0.25, 0.03), trim)
    }
  }
  // Columns between the arches, square piers at both ends
  const edges = [plan.from, ...openings.flat(), plan.to]
  for (let i = 0; i < edges.length; i += 2) {
    const s = (edges[i] + edges[i + 1]) / 2
    const [x, z] = point(forward ? start + s : start - s)
    const [cx, cz] = axis === 'x' ? [x, z - out * 0.225] : [x - out * 0.225, z]
    const foot = ground(cx, cz)
    if (style.piers || i === 0 || i === edges.length - 2) {
      const half = (edges[i + 1] - edges[i]) / 2
      const [hx, hz] = axis === 'x' ? [half, 0.225] : [0.225, half]
      kit.box(cx - hx, cx + hx, foot - 0.5, spring, cz - hz, cz + hz, style.wall)
      kit.box(cx - hx - 0.05, cx + hx + 0.05, spring - 0.18, spring, cz - hz - 0.05, cz + hz + 0.05, STONE)
    } else {
      kit.column(cx, cz, foot - 0.3, spring, 0.19, STONE)
      kit.box(cx - 0.27, cx + 0.27, foot - 0.5, foot + 0.2, cz - 0.27, cz + 0.27, STONE)
    }
  }
  for (const i of a.low ?? []) {
    const [s, e] = arcadeOpenings(a)[i]
    const inner = line - out * 0.4
    const sides = [Math.min(line, inner), Math.max(line, inner)]
    const [bx0, bx1, bz0, bz1] = axis === 'x' ? [s - 0.4, e + 0.4, ...sides] : [...sides, s - 0.4, e + 0.4]
    kit.box(bx0, bx1, -2, a.lowTop - 0.12, bz0, bz1, style.wall)
    kit.box(bx0 - 0.05, bx1 + 0.05, a.lowTop - 0.12, a.lowTop, bz0 - 0.05, bz1 + 0.05, STONE)
  }
  if (a.roof) addLeanRoof(kit, a, style.tile)
}

/** Stone surround of a passage that is open up to `top`. */
function addPortal(kit, [x, z, side, width, top], ground) {
  const { out } = SIDES[side]
  const face = faceAt(kit, x, z, side)
  const y = ground(x + out[0] * 0.5, z + out[1] * 0.5)
  const height = top - y
  const bar = (x0, x1, y0, y1, depth) => face.place(new THREE.BoxGeometry(x1 - x0, y1 - y0, depth)
    .translate((x0 + x1) / 2, y + (y0 + y1) / 2, depth / 2), STONE)
  bar(-width / 2 - 0.45, -width / 2, -0.6, height, 0.2)
  bar(width / 2, width / 2 + 0.45, -0.6, height, 0.2)
  bar(-width / 2 - 0.45, width / 2 + 0.45, height, height + 0.55, 0.2)
  bar(-width / 2 - 0.65, width / 2 + 0.65, height + 0.55, height + 0.72, 0.36)
}

/** Two pointed doorways under one big carved arch, as in Blacker's court. */
function addTwinArch(kit, [x, z, side], ground) {
  const { out } = SIDES[side]
  const face = faceAt(kit, x, z, side)
  const y = ground(x + out[0] * 0.6, z + out[1] * 0.6)
  const half = new THREE.Shape().moveTo(-1.9, 0).absarc(0, 0, 1.9, Math.PI, 0, true)
  face.place(new THREE.ShapeGeometry(half, 10).translate(0, y + 2.6, 0.05), STONE)
  addArchBand(face, [-1.75, 1.75], y + 2.6, 0.22, '#c2b7a2')
  face.panel(0, y + 1.3, 3.8, 2.6, STONE, 0.05)
  for (const s of [-1, 1]) {
    const door = new THREE.Shape().moveTo(-0.65, 0).lineTo(0.65, 0).lineTo(0.65, 2.7)
      .quadraticCurveTo(0.6, 3.3, 0, 3.75).quadraticCurveTo(-0.6, 3.3, -0.65, 2.7)
    face.place(new THREE.ShapeGeometry(door, 4).translate(s * 0.85, y, 0.08), '#2b3338')
    face.panel(s * 0.85, y + 1.35, 0.06, 2.7, '#6b6a62', 0.11).panel(s * 0.85, y + 2.2, 1.3, 0.06, '#6b6a62', 0.11)
  }
  face.place(new THREE.CylinderGeometry(0.1, 0.12, 2.9, 8).translate(0, y + 1.45, 0.14), STONE)
}

function addBalcony(kit, [x, z, side, width, y]) {
  const face = faceAt(kit, x, z, side)
  const bar = (w, h, d, bx, by, bz, color = METAL) =>
    face.place(new THREE.BoxGeometry(w, h, d).translate(bx, by, bz), color)
  bar(width, 0.18, 1, 0, y, 0.5, STONE)
  bar(width, 0.05, 0.05, 0, y + 1, 0.95)
  for (const s of [-1, 1]) bar(0.05, 0.05, 0.95, (s * width) / 2, y + 1, 0.48)
  const count = Math.round(width / 0.25)
  for (let i = 0; i <= count; i++) bar(0.025, 0.95, 0.025, -width / 2 + (width * i) / count, y + 0.55, 0.95)
}

/** Flat-roofed lounge: walls of glass under a wide concrete edge. */
function addFlat(kit, { at: [x0, x1, z0, z1], top, glass = [] }, style, ground) {
  if (!glass.length) {
    kit.box(x0 - 0.2, x1 + 0.2, top - 0.25, top + 0.05, z0 - 0.2, z1 + 0.2, style.trim)
    return
  }
  const o = 0.9
  const bounds = [glass.includes('w') ? x0 - o : x0, glass.includes('e') ? x1 + o : x1,
    glass.includes('n') ? z0 - o : z0, glass.includes('s') ? z1 + o : z1]
  kit.box(bounds[0], bounds[1], top - 1, top + 0.05, bounds[2], bounds[3], AGGREGATE)
  const walls = { n: [[x1, z0], [x0, z0]], s: [[x0, z1], [x1, z1]], e: [[x1, z1], [x1, z0]], w: [[x0, z0], [x0, z1]] }
  for (const side of glass) {
    const [a, b] = walls[side]
    const face = kit.face(a, b)
    const { out } = SIDES[side]
    const low = ground((a[0] + b[0]) / 2 + out[0], (a[1] + b[1]) / 2 + out[1])
    const [y0, y1] = [low - 0.4, top - 1]
    face.panel(face.length / 2, (y0 + y1) / 2, face.length, y1 - y0, GLASS, 0.05)
    const count = Math.round(face.length / 1.8)
    for (let i = 0; i <= count; i++) {
      const s = (face.length * i) / count
      face.panel(s, (y0 + y1) / 2, 0.09, y1 - y0, METAL, 0.09)
      face.panel(s, top - 0.48, 0.05, 1, '#8f8775', o + 0.02) // joints in the concrete edge
    }
  }
}

function addTower(kit, { at: [x0, x1, z0, z1], eave, top, open, sides }, style) {
  const [x, z] = [(x0 + x1) / 2, (z0 + z1) / 2]
  if (sides) {
    const r = (x1 - x0) / 2
    const drum = (r0, r1, y0, y1, color) => kit.add(new THREE.CylinderGeometry(r1, r0, y1 - y0, sides)
      .rotateY(Math.PI / sides).translate(x, (y0 + y1) / 2, z), color)
    drum(r - 0.6, r - 0.6, -2, eave, style.wall)
    drum(r + 0.2, 0.05, eave, top, style.tile)
    for (let i = 0; i < sides; i++) {
      const a = (i * Math.PI * 2) / sides
      const d = (r - 0.6) * Math.cos(Math.PI / sides) + 0.04
      const pane = (w, h, lift, color) => kit.add(new THREE.PlaneGeometry(w, h)
        .translate(0, eave - 1.4, d + lift).rotateY(a).translate(x, 0, z), color)
      pane(1.4, 1.5, 0, style.frame)
      pane(1.15, 1.25, 0.03, GLASS)
    }
    return
  }
  const inset = [x0 + 0.5, x1 - 0.5, z0 + 0.5, z1 - 0.5]
  kit.box(inset[0], inset[1], -2, open ?? eave, inset[2], inset[3], style.wall)
  if (open) {
    for (const px of [inset[0], inset[1] - 0.5]) {
      for (const pz of [inset[2], inset[3] - 0.5]) kit.box(px, px + 0.5, open, eave, pz, pz + 0.5, style.wall)
    }
  }
  kit.roof(x0, x1, z0, z1, eave, top, { hips: [(z1 - z0) / 2, (z1 - z0) / 2 - 0.05], color: style.tile })
}

export function createHouse(house, { base }, heightAt) {
  const kit = createKit()
  const ground = (x, z) => heightAt(x, z) - base
  const style = { ...STYLES[house.style], piers: house.style === 'avery' }
  const walls = wallBlocks(house)

  for (const [x0, x1, z0, z1, y0, y1] of walls) kit.box(x0, x1, y0, y1, z0, z1, style.wall)
  for (const { roof: [x0, x1, z0, z1], axis, eave, ridge, hips } of house.wings) {
    kit.roof(x0, x1, z0, z1, eave, ridge, { axis, hips, color: style.tile, wall: style.wall })
  }
  addWindows(kit, house, style, walls, ground)
  for (const flat of house.flats ?? []) addFlat(kit, flat, style, ground)
  for (const tower of house.towers ?? []) addTower(kit, tower, style)
  for (const arcade of house.arcades ?? []) addArcade(kit, arcade, style, ground)
  for (const c of house.colonnades ?? []) {
    addLeanRoof(kit, c, style.tile)
    for (const [x, z] of colonnadePoints(c)) kit.column(x, z, ground(x, z) - 0.3, c.low, 0.18, STONE)
  }
  for (const { at: [x0, x1, z0, z1], top, columns, tile } of house.walks ?? []) {
    kit.box(x0, x1, top - (tile ? 0.2 : 0.4), top, z0, z1, tile ? style.tile : house.style === 'north' ? AGGREGATE : style.wall)
    for (const [x, z] of columns) {
      kit.add(new THREE.CylinderGeometry(0.17, 0.17, top - ground(x, z), 8, 1, true)
        .translate(x, (top + ground(x, z)) / 2 - 0.2, z), house.style === 'north' ? CONCRETE : STONE)
    }
  }
  for (const [x, z, side, kind] of house.doors ?? []) {
    const { out } = SIDES[side]
    faceAt(kit, x, z, side).door(0, ground(x + out[0] * 0.6, z + out[1] * 0.6), kind, { canopy: false, step: false })
  }
  for (const portal of house.portals ?? []) addPortal(kit, portal, ground)
  for (const arch of house.twinArches ?? []) addTwinArch(kit, arch, ground)
  if (house.balcony) addBalcony(kit, house.balcony)
  for (const [x0, x1, z0, z1, kind] of house.floors ?? []) {
    kit.floor(x0, x1, z0, z1, ground, kind === 'concrete' ? CONCRETE : style.floor)
  }
  for (const [x, z, top] of house.chimneys ?? []) {
    kit.box(x - 0.55, x + 0.55, top - 2.6, top - 0.35, z - 0.45, z + 0.45, style.wall)
    kit.box(x - 0.65, x + 0.65, top - 0.35, top - 0.15, z - 0.55, z + 0.55, style.tile)
  }
  if (house.well) {
    const [x, z] = house.well
    const profile = [[1.25, 0], [1.25, 0.18], [0.75, 0.2], [0.6, 0.5], [0.85, 1], [0.95, 1.05], [0.8, 1.05], [0.75, 0.75], [0, 0.7]]
    kit.add(new THREE.LatheGeometry(profile.map((p) => new THREE.Vector2(...p)), 16).translate(x, ground(x, z), z), STONE)
  }
  if (house.checker) {
    const [x, z, columns, rows, size] = house.checker
    const squares = []
    for (let i = 0; i < columns; i++) {
      for (let j = i % 2; j < rows; j += 2) {
        squares.push([[0, 0], [0, 1], [1, 1], [1, 0]].map(([a, b]) => {
          const [px, pz] = [x + (i + a) * size, z + (j + b) * size]
          return [px, ground(px, pz) + 0.09, pz]
        }))
      }
    }
    kit.faces(squares, '#7f7d78')
  }
  if (house.stage) {
    const [x0, x1, z0, z1, height] = house.stage
    const y = ground((x0 + x1) / 2, z1)
    kit.box(x0, x1, y - 0.5, y + height, z0, z1, '#6b4630')
    kit.box(x0, x1, y - 0.5, y + height / 2, z1, z1 + 0.4, '#7a5238')
  }

  const group = new THREE.Group()
  group.position.y = base
  group.add(kit.build(house.name))
  for (const [x, z, side, , top, text] of house.portals ?? []) {
    if (!text) continue
    const { out } = SIDES[side]
    group.add(createLettering(text, {
      x: x + out[0] * 0.22, y: top + 0.28, z: z + out[1] * 0.22,
      angle: Math.atan2(out[0], out[1]), height: 0.36, color: '#6f6656',
    }))
  }
  return group
}
