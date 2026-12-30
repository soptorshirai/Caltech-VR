// Fine detail for everything that is built: plaster grain, roof tiles, bricks and
// reflecting glass. It is all in the coloring, so it adds no triangles.
import * as THREE from 'three'

export const SURFACE = { plain: 0, wall: 1, shingle: 2, tile: 3, brick: 4, glass: 5, flat: 6, floor: 7 }

const SIZE = 512 // pixels
const METERS = 2 // covered by one repeat of the pattern

/** Repeatable "random" numbers from 0 to 1. */
export function createRandom(seed = 1) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647
}

/** Where a point falls on the pattern, in meters across and up its surface. */
export function surfaceCoords(x, y, z, nx, ny, nz) {
  const flat = Math.hypot(nx, nz)
  if (flat < 0.12) return [x, z]
  const [tx, tz] = [-nz / flat, nx / flat]
  return [x * tx + z * tz, flat > 0.99 ? y : y / flat]
}

const hsl = {}
function classify(color, ny) {
  color.getHSL(hsl, THREE.SRGBColorSpace)
  const { h, s, l } = hsl
  const reddish = (h < 0.07 || h > 0.96) && s > 0.16 && s < 0.62 && l < 0.6
  if (reddish && ny > 0.12 && ny < 0.985) return SURFACE.tile
  if (Math.abs(ny) < 0.5 && h > 0.45 && h < 0.68 && l < 0.48) return SURFACE.glass
  if (h > 0.15 && h < 0.45 && s > 0.15) return SURFACE.plain // plants
  return Math.abs(ny) < 0.3 ? SURFACE.wall : SURFACE.flat
}

/** Works out from color and slope what each triangle is made of. Needs separate triangles. */
export function addSurface(geometry, forced) {
  const { position: p, color: c } = geometry.attributes
  const out = new Float32Array(p.count * 3)
  const [a, b, d, n] = [0, 0, 0, 0].map(() => new THREE.Vector3())
  const color = new THREE.Color()
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i)
    n.subVectors(b.fromBufferAttribute(p, i + 1), a).cross(d.fromBufferAttribute(p, i + 2).sub(a)).normalize()
    const kind = forced ?? classify(color.fromBufferAttribute(c, i), n.y)
    for (let k = i; k < i + 3; k++) {
      out.set(surfaceCoords(p.getX(k), p.getY(k), p.getZ(k), n.x, n.y, n.z), k * 3)
      out[k * 3 + 2] = kind
    }
  }
  geometry.setAttribute('surface', new THREE.BufferAttribute(out, 3))
  return geometry
}

/** Four patterns in one image: red plaster, green shingles, blue round tiles, alpha bricks. */
function createPatterns() {
  const data = new Uint8Array(SIZE * SIZE * 4)
  const random = createRandom(7)
  const tone = Array.from({ length: 4096 }, random)
  const blotch = (x, y, cells) => {
    // Smooth noise that repeats at the edges
    const [gx, gy] = [(x / SIZE) * cells, (y / SIZE) * cells]
    const [ix, iy] = [Math.floor(gx), Math.floor(gy)]
    const [fx, fy] = [gx - ix, gy - iy].map((t) => t * t * (3 - 2 * t))
    const at = (i, j) => tone[((j % cells) * cells + (i % cells) + cells * 17) % 4096]
    return (at(ix, iy) * (1 - fx) + at(ix + 1, iy) * fx) * (1 - fy)
      + (at(ix, iy + 1) * (1 - fx) + at(ix + 1, iy + 1) * fx) * fy
  }
  /** Rows of rectangles, every second row shifted by half: distance to the joint, and a tone. */
  const rows = (x, y, across, up) => {
    const row = Math.floor((y / SIZE) * up)
    const s = (x / SIZE) * across + (row % 2) / 2
    const column = Math.floor(s) % across
    const [u, v] = [s - Math.floor(s), (y / SIZE) * up - row]
    return { u, v, tone: tone[(row * 61 + column * 7) % 4096] }
  }
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const i = (y * SIZE + x) * 4
      const grain = random()
      data[i] = 128 + (blotch(x, y, 8) - 0.5) * 8 + (blotch(x, y, 32) - 0.5) * 18 + (grain - 0.5) * 26

      const shingle = rows(x, y, 8, 12)
      data[i + 1] = shingle.v < 0.12 || shingle.u < 0.03 ? 74 : 112 + shingle.tone * 34 + (grain - 0.5) * 20

      // Rounded tiles: bright ridges, dark troughs, and a shadow under each overlap
      const column = (x / SIZE) * 8
      const row = Math.floor((y / SIZE) * 5)
      const round = Math.sin((column % 1) * Math.PI)
      const lap = (y / SIZE) * 5 - row
      const own = tone[(row * 37 + Math.floor(column) * 11) % 4096]
      data[i + 2] = Math.min(255, (62 + 74 * Math.sqrt(round) + own * 30) * (lap < 0.13 ? 0.68 : 1))

      const brick = rows(x, y, 10, 20)
      const joint = brick.u < 0.05 || brick.u > 0.95 || brick.v < 0.1 || brick.v > 0.9
      data[i + 3] = joint ? 164 : 100 + brick.tone * 44 + (grain - 0.5) * 16
    }
  }
  const map = new THREE.DataTexture(data, SIZE, SIZE)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.magFilter = THREE.LinearFilter
  map.minFilter = THREE.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.anisotropy = 4
  map.needsUpdate = true
  return map
}

let patterns = null
const shared = {
  shadowMap: { value: null },
  shadowArea: { value: new THREE.Vector4() },
  horizonColor: { value: new THREE.Color() },
  zenithColor: { value: new THREE.Color() },
}

/** Call once, before building anything that uses the material. */
export function setSurroundings({ shadows, horizon, zenith }) {
  shared.shadowMap.value = shadows.map
  shared.shadowArea.value.copy(shadows.area)
  shared.horizonColor.value.set(horizon)
  shared.zenithColor.value.set(zenith)
}

/**
 * Material for merged, vertex-colored shapes with a `surface` attribute.
 * With `walls`, windows come from an image stack, picked by a `layer` attribute.
 */
export function createSurfaceMaterial(walls = null) {
  patterns ??= createPatterns()
  const material = new THREE.MeshLambertMaterial({ vertexColors: true })
  if (walls) material.defines = { WALLS: '' }
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shared, { patterns: { value: patterns }, wallMap: { value: walls } })
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', /* glsl */ `#include <common>
        attribute vec3 surface;
        varying vec2 vPattern;
        varying vec4 vPick;
        varying vec4 vKind; // glass, floor, height up a wall, any pattern
        varying vec2 vPlace;
        #ifdef WALLS
          attribute float layer;
          varying vec3 vWall;
        #endif`)
      .replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
        #define IS(kind) (abs(surface.z - kind) < 0.5 ? 1.0 : 0.0)
        vPattern = surface.xy / ${METERS.toFixed(1)};
        vPick = vec4(IS(1.0) + IS(6.0) + IS(7.0), IS(2.0), IS(3.0), IS(4.0));
        vKind = vec4(IS(5.0), IS(4.0) + IS(7.0), mix(9.0, surface.y, IS(1.0)), dot(vPick, vec4(1.0)));
        vPlace = (modelMatrix * vec4(position, 1.0)).xz;
        #ifdef WALLS
          vWall = vec3(uv, layer);
        #endif`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', /* glsl */ `#include <common>
        uniform sampler2D patterns;
        uniform sampler2D shadowMap;
        uniform vec4 shadowArea;
        uniform vec3 horizonColor;
        uniform vec3 zenithColor;
        varying vec2 vPattern;
        varying vec4 vPick;
        varying vec4 vKind;
        varying vec2 vPlace;
        #ifdef WALLS
          uniform sampler2DArray wallMap;
          varying vec3 vWall;
        #endif`)
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
        float glass = vKind.x;
        diffuseColor.rgb *= mix(1.0, dot(texture2D(patterns, vPattern), vPick) * 2.0, vKind.w);
        #ifdef WALLS
          vec4 wall = texture(wallMap, vWall);
          diffuseColor.rgb *= wall.rgb;
          glass = max(glass, clamp((1.0 - wall.a) * 2.0, 0.0, 1.0));
        #endif
        // Walls get a little darker toward the ground, where less light reaches
        diffuseColor.rgb *= mix(0.78, 1.0, smoothstep(-0.2, 1.6, vKind.z));
        if (vKind.y > 0.5) {
          float light = texture2D(shadowMap, (vPlace - shadowArea.xy) * shadowArea.zw).r;
          diffuseColor.rgb *= mix(vec3(0.56, 0.6, 0.7), vec3(1.0), light);
        }`)
      .replace('#include <opaque_fragment>', /* glsl */ `
        if (glass > 0.01) {
          vec3 eye = normalize(vViewPosition);
          vec3 bounce = reflect(-eye, normal);
          float up = dot(bounce, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
          // Sky above, and something like dark treetops below the horizon
          vec3 seen = mix(vec3(0.07, 0.1, 0.05), mix(horizonColor, zenithColor, max(up, 0.0)), smoothstep(-0.04, 0.12, up));
          float mirror = 0.16 + 0.7 * pow(1.0 - max(dot(eye, normal), 0.0), 3.0);
          outgoingLight = mix(outgoingLight, seen, mirror * glass);
        }
        #include <opaque_fragment>`)
  }
  return material
}
