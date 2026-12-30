import * as THREE from 'three'
import { distanceToSegment } from './geometry.js'
import { createRandom } from './surface.js'

const LAWN_PIXELS_PER_METER = 2
const MASK_PIXELS_PER_METER = 4

export const BASE_COLOR = '#8b9a6b'
const AREA_COLORS = { grass: '#7a9a58', pitch: '#6c9450', court: '#a9705a' }
const ROADS = new Set(['secondary', 'tertiary', 'residential', 'unclassified', 'service'])

function createCanvas(area, pixelsPerMeter, background) {
  const canvas = document.createElement('canvas')
  canvas.width = (area.maxX - area.minX) * pixelsPerMeter
  canvas.height = (area.maxZ - area.minZ) * pixelsPerMeter
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = background
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.scale(pixelsPerMeter, pixelsPerMeter)
  ctx.translate(-area.minX, -area.minZ)
  ctx.lineCap = ctx.lineJoin = 'round'
  return { canvas, ctx }
}

function trace(ctx, points) {
  points.forEach(([x, z], i) => (i ? ctx.lineTo(x, z) : ctx.moveTo(x, z)))
}
function fill(ctx, color, polygons) {
  ctx.fillStyle = color
  ctx.beginPath()
  for (const ring of polygons.flat()) {
    trace(ctx, ring)
    ctx.closePath()
  }
  ctx.fill('evenodd')
}
function stroke(ctx, color, { points, width }) {
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.beginPath()
  trace(ctx, points)
  ctx.stroke()
}

/** Two patterns in one repeating image: grit in red, grass blades in green. */
function createNoise() {
  const size = 512 // laid over 4 m
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  const random = createRandom(3)
  ctx.fillStyle = '#6c6c6c'
  ctx.fillRect(0, 0, size, size)
  ctx.lineWidth = 1.6
  for (let i = 0; i < 26000; i++) {
    const [x, y] = [random() * size, random() * size]
    const tone = Math.round(70 + random() * 125)
    const [dx, dy] = [(random() - 0.5) * 9, -3 - random() * 8]
    ctx.strokeStyle = `rgb(${tone},${tone},${tone})`
    ctx.beginPath()
    for (const ox of [0, x < 12 ? size : -size]) { // again at the far edge, so it repeats
      ctx.moveTo(x + ox, y)
      ctx.lineTo(x + ox + dx, y + dy)
    }
    ctx.stroke()
  }
  const grass = ctx.getImageData(0, 0, size, size).data
  const data = new Uint8Array(size * size * 4)
  for (let i = 0; i < size * size; i++) {
    data[i * 4] = 90 + random() * 75
    data[i * 4 + 1] = grass[i * 4]
    data[i * 4 + 3] = 255
  }
  const texture = new THREE.DataTexture(data, size, size)
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.magFilter = THREE.LinearFilter
  texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.needsUpdate = true
  return texture
}

/** Center lines and crosswalks. Which roads have a center line is a guess from their type. */
function paintRoadMarkings(paths, lawn, mask) {
  const roads = paths.filter((p) => ROADS.has(p.kind))
  const isRoad = (p, margin) => roads.some(({ points, width }) =>
    points.some((b, i) => i && distanceToSegment(p, points[i - 1], b) < width / 2 - margin))
  const mark = (color, points, width) => {
    stroke(lawn, color, { points, width: width + 1.2 })
    mask.lineCap = 'butt'
    stroke(mask, '#00f', { points, width })
    mask.lineCap = 'round'
  }
  /** Calls visit(point, direction) every `step` meters along a line. */
  const walk = (points, step, visit) => {
    for (let i = 1; i < points.length; i++) {
      const [a, b] = [points[i - 1], points[i]]
      const length = Math.hypot(b[0] - a[0], b[1] - a[1])
      const d = [(b[0] - a[0]) / length, (b[1] - a[1]) / length]
      for (let s = step / 2; s < length; s += step) visit([a[0] + d[0] * s, a[1] + d[1] * s], d)
    }
  }
  const crossings = paths.filter((p) => p.crossing)
  const isCrossing = (p) => crossings.some(({ points }) =>
    points.some((b, i) => i && distanceToSegment(p, points[i - 1], b) < 2.6))

  for (const road of roads) {
    if (!road.centerLine) continue
    let run = []
    const paint = () => {
      if (run.length > 1) mark('#d9b04a', run, 0.36)
      run = []
    }
    walk(road.points, 1, (p, d) => {
      const junction = roads.some((other) => other !== road && other.kind !== 'service' && other.points.some((b, i) => {
        if (!i) return false
        const a = other.points[i - 1]
        const cross = Math.abs(d[0] * (b[1] - a[1]) - d[1] * (b[0] - a[0])) / Math.hypot(b[0] - a[0], b[1] - a[1])
        return cross > 0.5 && distanceToSegment(p, a, b) < other.width / 2 + 1.5
      }))
      if (junction || isCrossing(p)) paint()
      else run.push(p)
    })
    paint()
  }
  for (const { points, crossing } of crossings) {
    if (crossing !== 'marked') continue
    walk(points, 1.2, (p, d) => {
      const [a, b] = [-1.3, 1.3].map((s) => [p[0] - d[1] * s, p[1] + d[0] * s])
      if ([a, b].every((q) => isRoad(q, 0.5))) mark('#eeeae0', [a, b], 0.6)
    })
  }
}

/**
 * Lawns, paths, roads and water, painted into images laid over the terrain. They
 * follow every slope that way, and add no triangles or draw calls.
 *
 * Paths, roads and water are stored as masks (red, green, blue). Blue on top of
 * green is a road marking, which takes its color from the lawn image. The shader cuts
 * each mask at its halfway point, which keeps edges crisp right at your feet.
 */
export function createGroundMaterial({ area, surfaces, water, paths }, skyColor, shadows) {
  const lawn = createCanvas(area, LAWN_PIXELS_PER_METER, BASE_COLOR)
  for (const kind of ['grass', 'pitch', 'court']) {
    for (const s of surfaces) if (s.kind === kind) fill(lawn.ctx, AREA_COLORS[kind], s.polygons)
  }

  const mask = createCanvas(area, MASK_PIXELS_PER_METER, '#000')
  mask.ctx.globalCompositeOperation = 'lighter' // so the three masks don't erase each other
  for (const s of surfaces) {
    if (s.kind === 'paved') fill(mask.ctx, '#f00', s.polygons)
    if (s.kind === 'parking') fill(mask.ctx, '#0f0', s.polygons)
  }
  for (const p of paths) if (!p.crossing) stroke(mask.ctx, ROADS.has(p.kind) ? '#0f0' : '#f00', p)
  paintRoadMarkings(paths, lawn.ctx, mask.ctx)
  for (const w of water) fill(mask.ctx, '#00f', w.polygons)

  const map = new THREE.CanvasTexture(lawn.canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 4
  const maskMap = new THREE.CanvasTexture(mask.canvas)
  maskMap.anisotropy = 8

  const time = { value: 0 }
  const material = new THREE.MeshLambertMaterial({ map })
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      maskMap: { value: maskMap },
      maskSize: { value: new THREE.Vector2(mask.canvas.width, mask.canvas.height) },
      noiseMap: { value: createNoise() },
      shadowMap: { value: shadows.map },
      pathColor: { value: new THREE.Color('#d3cab8') },
      roadColor: { value: new THREE.Color('#74787c') },
      waterColor: { value: new THREE.Color('#1f5566') },
      skyColor: { value: new THREE.Color(skyColor) },
      time,
    })
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGround;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGround = position;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', /* glsl */ `#include <common>
        varying vec3 vGround;
        uniform sampler2D maskMap;
        uniform sampler2D noiseMap;
        uniform sampler2D shadowMap;
        float waterAmount;
        uniform vec2 maskSize;
        uniform vec3 pathColor;
        uniform vec3 roadColor;
        uniform vec3 waterColor;
        uniform vec3 skyColor;
        uniform float time;`)
      .replace('#include <map_fragment>', /* glsl */ `
        vec2 texel = fwidth(vMapUv * maskSize);
        // Crisp edges close up. Far away it fades to the plain, smooth mask.
        float softness = clamp(max(texel.x, texel.y), 0.03, 1.0);
        vec3 raw = texture2D(maskMap, vMapUv).rgb;
        vec3 masks = clamp((raw - 0.5) / softness + 0.5, 0.0, 1.0);
        float marking = masks.b * masks.g;
        waterAmount = masks.b * (1.0 - masks.g);
        vec2 grains = texture2D(noiseMap, vGround.xz * 0.25).rg * 2.0; // grit, grass blades
        float fine = grains.r;
        float broad = texture2D(noiseMap, vGround.xz * 0.006).r * 2.0;
        float near = 1.0 - smoothstep(0.012, 0.05, max(fwidth(vGround.x), fwidth(vGround.z)));
        vec3 painted = texture2D(map, vMapUv).rgb;
        vec3 surface = painted * mix(1.0, grains.g, 0.75) * mix(1.0, broad, 0.35);
        // Pale curb just outside the edge of every road
        float curb = smoothstep(0.08, 0.22, raw.g) * (1.0 - masks.g) * (1.0 - min(softness, 1.0));
        surface = mix(surface, pathColor * 0.92, curb);
        surface = mix(surface, roadColor * mix(1.0, fine, 0.3) * mix(1.0, broad, 0.12), masks.g);
        surface = mix(surface, painted * mix(1.0, fine, 0.2), marking);
        // Paths are poured in slabs, with a joint every 1.5 m
        vec2 slab = fract(vGround.xz / 1.5);
        vec2 joint = min(slab, 1.0 - slab) * 1.5;
        float groove = (1.0 - smoothstep(0.008, 0.022, min(joint.x, joint.y))) * near;
        surface = mix(surface, pathColor * mix(1.0, fine, 0.18) * mix(1.0, broad, 0.1) * (1.0 - 0.3 * groove), masks.r);
        surface *= mix(vec3(0.56, 0.6, 0.7), vec3(1.0), texture2D(shadowMap, vec2(vMapUv.x, 1.0 - vMapUv.y)).r);
        diffuseColor.rgb *= surface;`)
      .replace('#include <opaque_fragment>', /* glsl */ `
        if (waterAmount > 0.0) {
          vec3 toEye = cameraPosition - vGround;
          // Small ripples, flattened with distance so they don't shimmer
          float calm = 0.045 / (1.0 + length(toEye) * 0.06);
          vec2 p = vGround.xz;
          vec2 slope = calm * vec2(
            sin(p.x * 11.3 + p.y * 5.1 + time * 1.7) + sin(p.x * 6.2 - p.y * 13.7 - time * 1.4),
            sin(p.y * 12.1 - p.x * 4.9 + time * 1.5) + sin(p.y * 17.3 + p.x * 9.7 - time * 2.1));
          float facing = max(dot(normalize(toEye), normalize(vec3(slope.x, 1.0, slope.y))), 0.0);
          float reflected = 0.06 + 0.84 * pow(1.0 - facing, 3.0);
          outgoingLight = mix(outgoingLight, mix(waterColor, skyColor, reflected), waterAmount);
        }
        #include <opaque_fragment>`)
  }
  return { material, setTime: (seconds) => (time.value = seconds) }
}
