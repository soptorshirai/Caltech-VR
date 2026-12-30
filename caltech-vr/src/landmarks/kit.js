import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { doorBoxes } from '../doors.js'
import { paint } from '../paint.js'
import { addSurface, createSurfaceMaterial, SURFACE } from '../surface.js'
import { arcadeOpenings } from './shapes.js'

const FRAME = '#cfc6b2'
const GLASS = '#35424d'
const UP = new THREE.Vector3(0, 1, 0)
let material = null // shared by every landmark

/** Fakes the light that pale paving bounces up onto surfaces facing down. */
export function addBounceLight(geometry) {
  const { normal, color } = geometry.attributes
  const bounce = [1.7, 2.0, 3.4] // extra red, green, blue; evens out the brown ground light
  for (let i = 0; i < normal.count; i++) {
    const down = Math.max(0, -normal.getY(i)) ** 2 // slanted faces still catch some sky
    for (let c = 0; c < 3; c++) color.array[i * 3 + c] *= 1 + down * bounce[c]
  }
  return geometry
}

/** A row of arches from plans.js, measured from the start of its own wall. */
export const fromStart = (plan) => ({ ...plan, from: 0, to: plan.to - plan.from })

/** Collects colored shapes and merges them into one mesh, so one draw call per eye. */
export function createKit() {
  const parts = []

  const kit = {
    /** What it is made of is worked out from its color, unless `surface` says so. */
    add(geometry, color, surface) {
      const c = new THREE.Color(color)
      parts.push(addSurface(paint(geometry, () => c), surface))
      return kit
    },

    box(x0, x1, y0, y1, z0, z1, color) {
      return kit.add(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0)
        .translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), color)
    },

    column(x, z, y0, y1, radius, color) {
      const h = y1 - y0
      kit.add(new THREE.CylinderGeometry(radius * 0.85, radius, h, 8, 1, true).translate(x, y0 + h / 2, z), color)
      return kit.box(x - radius * 1.3, x + radius * 1.3, y1 - 0.25, y1, z - radius * 1.3, z + radius * 1.3, color)
    },

    /** An upright block with any floor plan, given as [x, z] corners. */
    prism(ring, y0, y1, color) {
      const shape = new THREE.Shape(ring.map(([x, z]) => new THREE.Vector2(x, z)))
      return kit.add(new THREE.ExtrudeGeometry(shape, { depth: y1 - y0, bevelEnabled: false })
        .rotateX(Math.PI / 2).translate(0, y1, 0), color)
    },

    /** A rough rounded lump: shrubs, vines, boulders. */
    blob(x, y, z, rx, ry, rz, color, detail = 1) {
      return kit.add(new THREE.IcosahedronGeometry(1, detail)
        .rotateY(x * 7 + z * 3).scale(rx, ry, rz).translate(x, y, z), color)
    },

    /** Floor finish laid on the sloping ground. `groundAt` gives heights in the kit's own terms. */
    floor(x0, x1, z0, z1, groundAt, color) {
      // 1 m squares, small enough to stay on top of the 4 m ground triangles
      const nx = Math.ceil(x1 - x0)
      const nz = Math.ceil(z1 - z0)
      const at = (i, j) => {
        const x = x0 + ((x1 - x0) * i) / nx
        const z = z0 + ((z1 - z0) * j) / nz
        return [x, groundAt(x, z) + 0.05, z]
      }
      const list = []
      for (let i = 0; i < nx; i++) {
        for (let j = 0; j < nz; j++) list.push([at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)])
      }
      const { h, s } = new THREE.Color(color).getHSL({})
      return kit.faces(list, color, undefined, h < 0.08 && s > 0.15 ? SURFACE.brick : SURFACE.floor)
    },

    /** Flat faces from lists of [x, y, z] corners, drawn on the side `toward` points to. */
    faces(list, color, toward = [0, 1, 0], surface) {
      const position = []
      const target = new THREE.Vector3(...toward)
      for (const corners of list) {
        const p = corners.map((c) => new THREE.Vector3(...c))
        const n = p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0]))
        if (n.dot(target) < 0) p.reverse()
        for (let i = 2; i < p.length; i++) for (const v of [p[0], p[i - 1], p[i]]) position.push(...v)
      }
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
      g.computeVertexNormals()
      return kit.add(g, color, surface)
    },

    /**
     * Tile roof with its ridge along x or z. `hips` is how far each end slopes in;
     * 0 makes a gable, filled with the wall color.
     */
    roof(x0, x1, z0, z1, eave, ridge, { axis = 'x', hips = [5, 5], color, wall }) {
      const along = axis === 'x'
      const [a0, a1, b0, b1] = along ? [x0, x1, z0, z1] : [z0, z1, x0, x1]
      const at = (a, y, b) => (along ? [a, y, b] : [b, y, a])
      const mid = (b0 + b1) / 2
      const r0 = at(a0 + hips[0], ridge, mid)
      const r1 = at(a1 - hips[1], ridge, mid)
      const c = [at(a0, eave, b0), at(a1, eave, b0), at(a1, eave, b1), at(a0, eave, b1)]
      kit.faces([[c[0], c[1], r1, r0], [c[2], c[3], r0, r1]], color)
      const ends = [[c[3], c[0], r0], [c[1], c[2], r1]]
      ends.forEach((end, i) => {
        const out = along ? [i ? 1 : -1, 0.01, 0] : [0, 0.01, i ? 1 : -1]
        kit.faces([end], hips[i] ? color : wall, out)
      })
      return kit.faces([c], '#a08c74', [0, -1, 0])
    },

    /** A wall seen from outside, from `a` to `b` ([x, z]) with `b` on the right. */
    face(a, b) {
      const u = new THREE.Vector3(b[0] - a[0], 0, b[1] - a[1])
      const length = u.length()
      u.normalize()
      const matrix = new THREE.Matrix4()
        .makeBasis(u, UP, new THREE.Vector3(-u.z, 0, u.x))
        .setPosition(a[0], 0, a[1])
      const place = (g, color) => kit.add(g.applyMatrix4(matrix), color)

      const face = {
        length,
        place,
        panel(x, y, w, h, color, out = 0.06) {
          place(new THREE.PlaneGeometry(w, h).translate(x, y, out), color)
          return face
        },
        window(x, y, w, h, { bars = true, frame = FRAME, glass = GLASS } = {}) {
          face.panel(x, y, w + 0.3, h + 0.3, frame, 0.06).panel(x, y, w, h, glass, 0.1)
          if (bars) face.panel(x, y, 0.07, h, frame, 0.13).panel(x, y + h * 0.15, w, 0.07, frame, 0.13)
          return face
        },
        /** A door standing at height `y`. Styles are in doors.js. */
        door(x, y, style, options) {
          for (const [x0, x1, y0, y1, d0, d1, color] of doorBoxes(style, options)) {
            place(new THREE.BoxGeometry(x1 - x0, y1 - y0, d1 - d0)
              .translate(x + (x0 + x1) / 2, y + (y0 + y1) / 2, (d0 + d1) / 2 + 0.1), color)
          }
          return face
        },
        /** Evenly spaced windows, one row per height in `ys`. `skip` leaves room for doors. */
        windows({ from = 0, to = length, count, ys, w = 1.2, h = 1.7, skip = [], ...options }) {
          const step = (to - from) / count
          for (const y of ys) {
            for (let i = 0; i < count; i++) if (!skip.includes(i)) face.window(from + step * (i + 0.5), y, w, h, options)
          }
          return face
        },
        /** A thick wall with a row of round arches cut through it. */
        arcade({ from = 0, to = length, count, open, spring, y0, y1, depth = 0.6, color }) {
          const shape = new THREE.Shape()
          shape.moveTo(from, y0)
          for (const [s, e] of arcadeOpenings({ from, to, count, open })) {
            shape.lineTo(s, y0)
            shape.lineTo(s, spring)
            shape.absarc((s + e) / 2, spring, (e - s) / 2, Math.PI, 0, true)
            shape.lineTo(e, y0)
          }
          shape.lineTo(to, y0)
          shape.lineTo(to, y1)
          shape.lineTo(from, y1)
          place(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 6 })
            .translate(0, 0, -depth), color)
          return face
        },
      }
      return face
    },

    build(name) {
      const mesh = new THREE.Mesh(
        addBounceLight(mergeGeometries(parts)),
        (material ??= createSurfaceMaterial()))
      mesh.name = name
      return mesh
    },
  }
  return kit
}

/** Raised lettering, drawn as one see-through panel facing `angle` (0 is south). */
export function createLettering(text, { x, y, z, angle, height, color, font: family = 'Georgia, serif' }) {
  const font = 96
  const canvas = document.createElement('canvas')
  let ctx = canvas.getContext('2d')
  const style = `600 ${font}px ${family}`
  ctx.font = style
  canvas.width = Math.ceil(ctx.measureText(text).width) + 20
  canvas.height = font * 1.3
  ctx = canvas.getContext('2d')
  ctx.font = style
  ctx.fillStyle = color
  ctx.textBaseline = 'middle'
  ctx.fillText(text, 10, canvas.height / 2)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry((height * canvas.width) / canvas.height, height),
    new THREE.MeshLambertMaterial({ map: texture, transparent: true, depthWrite: false }))
  mesh.position.set(x, y, z)
  mesh.rotation.y = angle
  return mesh
}
