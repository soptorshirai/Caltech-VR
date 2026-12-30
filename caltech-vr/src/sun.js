import * as THREE from 'three'

// From the southwest, high up: x is east, z is south.
export const SUN = [-40, 60, 55]

const PIXELS_PER_METER = 2
// How far a shadow moves for every meter of height
const SLIDE = [-SUN[0] / SUN[1], -SUN[2] / SUN[1]]

/**
 * Shadows of buildings and trees, painted once into an image that covers the
 * map. The sun never moves, so this costs almost nothing while you walk.
 */
export function createShadowMap({ area, buildings, trees }, heightAt) {
  const canvas = document.createElement('canvas')
  const width = (canvas.width = (area.maxX - area.minX) * PIXELS_PER_METER)
  const height = (canvas.height = (area.maxZ - area.minZ) * PIXELS_PER_METER)
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, width, height)
  ctx.scale(PIXELS_PER_METER, PIXELS_PER_METER)
  ctx.translate(-area.minX, -area.minZ)

  ctx.fillStyle = ctx.strokeStyle = '#2a2a2a'
  ctx.lineCap = 'round'
  for (const [x, z, h, r] of trees) {
    const [cx, cz] = [x + SLIDE[0] * h * 0.62, z + SLIDE[1] * h * 0.62]
    ctx.lineWidth = Math.min(0.5, h * 0.04)
    ctx.beginPath()
    ctx.moveTo(x, z)
    ctx.lineTo(cx, cz)
    ctx.stroke()
    ctx.beginPath()
    ctx.ellipse(cx, cz, Math.max(r, h * 0.28), r * 0.95, Math.atan2(SLIDE[1], SLIDE[0]), 0, Math.PI * 2)
    ctx.fill()
  }

  ctx.fillStyle = '#000'
  const fillRings = (rings) => {
    ctx.beginPath()
    for (const ring of rings) {
      ring.forEach(([x, z], i) => (i ? ctx.lineTo(x, z) : ctx.moveTo(x, z)))
      ctx.closePath()
    }
    ctx.fill('evenodd')
  }
  for (const { parts } of buildings) {
    for (const { y0, y1, polygons } of parts) {
      for (const polygon of polygons) {
        const floor = heightAt(...polygon[0][0])
        const slide = (y) => {
          const h = Math.max(0, y - floor)
          return ([x, z]) => [x + SLIDE[0] * h, z + SLIDE[1] * h]
        }
        const [low, high] = [slide(y0), slide(y1)]
        fillRings(polygon.map((ring) => ring.map(low)))
        fillRings(polygon.map((ring) => ring.map(high)))
        for (const ring of polygon) {
          ring.forEach((a, i) => {
            const b = ring[(i + 1) % ring.length]
            fillRings([[low(a), low(b), high(b), high(a)]])
          })
        }
      }
    }
  }

  const { data } = ctx.getImageData(0, 0, width, height)
  const light = new Uint8Array(width * height)
  for (let i = 0; i < light.length; i++) light[i] = data[i * 4]
  const map = new THREE.DataTexture(light, width, height, THREE.RedFormat)
  map.minFilter = map.magFilter = THREE.LinearFilter
  map.unpackAlignment = 1
  map.needsUpdate = true
  return {
    map,
    // x, z of the corner, then 1 / size: turns a place on the map into image coordinates
    area: new THREE.Vector4(area.minX, area.minZ, 1 / (area.maxX - area.minX), 1 / (area.maxZ - area.minZ)),
  }
}
