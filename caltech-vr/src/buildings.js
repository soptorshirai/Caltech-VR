import * as THREE from 'three'
import { bayCount, doorBoxes, DOOR_SIZES } from './doors.js'
import { ringArea } from './geometry.js'
import { createSurfaceMaterial, SURFACE, surfaceCoords } from './surface.js'
import { createWallImages, PLAIN, WALL } from './wall-images.js'

const CHUNK = 220 // meters. Buildings are merged per square, so unseen ones are skipped.
const CAMPUS_COLORS = ['#dccbab', '#d6c19d', '#e2d4ba', '#cfbb9b', '#d9c6b0']
const NEARBY_COLOR = '#c3c1ba'
const TILE_ROOF = '#b4684b'
const NEARBY_ROOFS = ['#8d7a6c', '#7f7d7c', '#a0705a']
const FLAT_ROOF = '#c9c4b8'

const CORNICE = { below: 0.4, above: 0.14, out: 0.16, wide: 0.42 } // meters

/** A guess from the kind of building. Real window shapes aren't in the map data. */
function wallImage(building, i) {
  if (!building.campus || /^(house|apartments|garage|residential)$/.test(building.kind)) return WALL.house
  return building.floors >= 3 && i % 5 < 2 ? WALL.modern : WALL.classic
}

/** Walls with generic windows, and flat or pitched roofs, and doors, merged into one mesh per square of the map. */
export function createBuildings({ buildings }, heightAt) {
  const chunks = new Map()
  const color = new THREE.Color()
  const white = new THREE.Color('#ffffff')

  buildings.forEach((building, i) => {
    if (building.landmark) return // has its own detailed model
    const [x, z] = building.parts[0].polygons[0][0][0]
    const key = `${Math.floor(x / CHUNK)},${Math.floor(z / CHUNK)}`
    if (!chunks.has(key)) chunks.set(key, { position: [], normal: [], color: [], uv: [], surface: [], layer: [] })
    const out = chunks.get(key)
    const wallColor = building.campus ? CAMPUS_COLORS[i % CAMPUS_COLORS.length] : NEARBY_COLOR
    const tileColor = building.campus ? TILE_ROOF : NEARBY_ROOFS[i % NEARBY_ROOFS.length]

    // Whole floors between the ground and the top of the wall
    const wallHeight = building.parts.at(-1).y1 - building.base
    const floors = Math.max(1, Math.min(building.floors, Math.round(wallHeight / 3)))
    const floorHeight = wallHeight / floors

    const layer = wallImage(building, i)
    const roofSurface = building.campus || i % NEARBY_ROOFS.length === 2 ? SURFACE.tile : SURFACE.shingle

    const vertex = (px, y, pz, nx, ny, nz, shade = 1, u = PLAIN, v = PLAIN) => {
      out.position.push(px, y, pz)
      out.normal.push(nx, ny, nz)
      out.uv.push(u, v)
      out.color.push(color.r * shade, color.g * shade, color.b * shade)
      const kind = Math.abs(ny) < 0.01 ? SURFACE.wall : Math.abs(ny) > 0.99 ? SURFACE.flat : roofSurface
      out.surface.push(...surfaceCoords(px, y - building.base, pz, nx, ny, nz), kind)
      out.layer.push(layer)
    }

    function walls(ring, y0, y1, isHole) {
      if (y0 < building.base && building.base < y1) {
        wallBand(ring, y0, building.base, isHole, false) // no windows at or below ground
        wallBand(ring, building.base, y1, isHole, building.windows)
      } else {
        wallBand(ring, y0, y1, isHole, building.windows)
      }
    }

    function wallBand(ring, y0, y1, isHole, windows) {
      const points = ringArea(ring) > 0 !== isHole ? ring : [...ring].reverse()
      points.forEach((a, j) => {
        const b = points[(j + 1) % points.length]
        const length = Math.hypot(b[0] - a[0], b[1] - a[1])
        const nx = (b[1] - a[1]) / length
        const nz = -(b[0] - a[0]) / length
        const bays = windows ? bayCount(length) : 0
        const quad = [[a, y0], [a, y1], [b, y1], [a, y0], [b, y1], [b, y0]]
        for (const [p, y] of quad) {
          const u = bays ? (p === b ? bays : 0) : PLAIN
          vertex(p[0], y, p[1], nx, 0, nz, 1, u, (y - building.base) / floorHeight)
        }
      })
    }

    /** Raised edge around a flat roof. */
    function cornice(ring, y, isHole) {
      const points = ringArea(ring) > 0 !== isHole ? ring : [...ring].reverse()
      const { below, above, out: depth, wide } = CORNICE
      points.forEach((a, j) => {
        const b = points[(j + 1) % points.length]
        const length = Math.hypot(b[0] - a[0], b[1] - a[1])
        if (length < 0.4) return
        const [ux, uz] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length]
        const n = [uz, 0, -ux]
        // Seen from outside, `b` is on the left
        const at = (s, h, d) => [a[0] + ux * s + n[0] * d, y + h, a[1] + uz * s + n[2] * d]
        const [s0, s1] = [-depth, length + depth]
        const quad = (corners, normal) => {
          for (const k of [0, 1, 2, 0, 2, 3]) vertex(...corners[k], ...normal)
        }
        quad([at(s1, -below, depth), at(s0, -below, depth), at(s0, above, depth), at(s1, above, depth)], n)
        quad([at(s1, above, depth), at(s0, above, depth), at(s0, above, depth - wide), at(s1, above, depth - wide)], [0, 1, 0])
        quad([at(s1, -below, 0), at(s0, -below, 0), at(s0, -below, depth), at(s1, -below, depth)], [0, -1, 0])
      })
    }

    function flat(polygon, y, up) {
      const rings = polygon.map((ring) => ring.map((p) => new THREE.Vector2(...p)))
      const points = rings.flat()
      for (const face of THREE.ShapeUtils.triangulateShape(rings[0], rings.slice(1))) {
        const [a, b, c] = face.map((k) => points[k])
        const facesUp = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) < 0
        for (const p of facesUp === up ? [a, b, c] : [a, c, b]) {
          vertex(p.x, y, p.y, 0, up ? 1 : -1, 0, up ? 0.82 : 0.7)
        }
      }
    }

    function pitched({ points, faces }) {
      const corner = points.map((p) => new THREE.Vector3(...p))
      const normal = new THREE.Vector3()
      const edge = new THREE.Vector3()
      for (const face of faces) {
        const outline = face.map((k) => new THREE.Vector2(corner[k].x, corner[k].z))
        for (const triangle of THREE.ShapeUtils.triangulateShape(outline, [])) {
          const [a, b, c] = triangle.map((k) => corner[face[k]])
          normal.subVectors(b, a).cross(edge.subVectors(c, a)).normalize()
          const order = normal.y > 0 ? [a, b, c] : [a, c, b]
          if (normal.y < 0) normal.negate()
          for (const p of order) vertex(p.x, p.y, p.z, normal.x, normal.y, normal.z)
        }
      }
    }

    /** A box standing on a wall at a door, without the back that nobody sees. */
    function doorBox(door, floor, [x0, x1, y0, y1, d0, d1, boxColor]) {
      color.set(boxColor)
      const { nx, nz } = door
      // Seen from outside, right is (nz, -nx)
      const at = (s, y, d) => [door.x + nz * s + nx * d, floor + y, door.z - nx * s + nz * d]
      const quad = (corners, n) => {
        for (const k of [0, 1, 2, 0, 2, 3]) vertex(...corners[k], ...n)
      }
      quad([at(x0, y0, d1), at(x1, y0, d1), at(x1, y1, d1), at(x0, y1, d1)], [nx, 0, nz])
      if (d1 - d0 < 0.08) return
      quad([at(x1, y0, d1), at(x1, y0, d0), at(x1, y1, d0), at(x1, y1, d1)], [nz, 0, -nx])
      quad([at(x0, y0, d0), at(x0, y0, d1), at(x0, y1, d1), at(x0, y1, d0)], [-nz, 0, nx])
      quad([at(x0, y1, d1), at(x1, y1, d1), at(x1, y1, d0), at(x0, y1, d0)], [0, 1, 0])
      if (y0 > 0.5) quad([at(x0, y0, d0), at(x1, y0, d0), at(x1, y0, d1), at(x0, y0, d1)], [0, -1, 0])
    }

    function addDoor(door) {
      const floor = heightAt(door.x + door.nx * 0.6, door.z + door.nz * 0.6)
      const room = building.base + wallHeight - floor
      const { width, height } = DOOR_SIZES[door.style]
      if (room < height + 0.05) return
      if (building.windows) {
        // Plain wall over the window the door replaces
        const top = Math.ceil((floor + height - building.base) / floorHeight) * floorHeight
        const half = Math.max(width / 2, door.bay * 0.27)
        doorBox(door, floor, [-half, half, -0.5, Math.min(room, building.base + top - floor), 0, 0.03, wallColor])
      }
      const canopy = room > height + 0.4
      for (const box of doorBoxes(door.style, { seed: i, canopy })) doorBox(door, floor, box)
    }

    building.doors?.forEach(addDoor)
    building.parts.forEach((part, n) => {
      const covered = building.parts[n + 1]?.overhang // its roof is hidden inside
      const floating = part.overhang || building.kind === 'roof'
      for (const polygon of part.polygons) {
        color.set(wallColor)
        polygon.forEach((ring, r) => walls(ring, part.y0, part.y1, r > 0))
        if (!covered && !building.roof) {
          color.set(FLAT_ROOF)
          flat(polygon, part.y1, true)
          if (building.campus) {
            color.set(wallColor).lerp(white, 0.35)
            polygon.forEach((ring, r) => cornice(ring, part.y1, r > 0))
          }
        }
        color.set(wallColor)
        if (floating) flat(polygon, part.y0, false)
      }
    })
    if (building.roof) {
      color.set(tileColor)
      pitched(building.roof)
    }
  })

  const group = new THREE.Group()
  const material = createSurfaceMaterial(createWallImages())
  for (const data of chunks.values()) {
    const geometry = new THREE.BufferGeometry()
    for (const [name, values] of Object.entries(data)) {
      geometry.setAttribute(name, new THREE.Float32BufferAttribute(values, { uv: 2, layer: 1 }[name] ?? 3))
    }
    group.add(new THREE.Mesh(geometry, material))
  }
  return group
}
