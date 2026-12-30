import * as THREE from 'three'

export const WALL = { classic: 0, modern: 1, house: 2 }
export const PLAIN = 0.03 // a spot in every image with no window

const SIZE = 512

/** Each draws one floor by one bay of wall. White takes on the building's color. */
const DRAW = [
  // Paired sashes in a stone surround, with a small ledge at each floor
  ({ box, glass, shade }) => {
    box('#efebe2', 0, 0.965, 1, 0.035)
    box('#d6d1c6', 0, 0.96, 1, 0.006)
    box('#e9e4d9', 0.22, 0.16, 0.56, 0.64)
    box('#c4bdb0', 0.26, 0.2, 0.48, 0.55)
    glass(0.285, 0.225, 0.43, 0.505)
    shade(0.285, 0.225, 0.43, 0.09)
    for (const x of [0.285, 0.7]) box('#8d8a83', x, 0.225, 0.015, 0.505)
    box('#d9d4c8', 0.487, 0.225, 0.026, 0.505)
    for (const y of [0.35, 0.53]) box('#d9d4c8', 0.285, y, 0.43, 0.012)
    box('#f7f3ea', 0.2, 0.78, 0.6, 0.035)
    box('#b3ac9f', 0.2, 0.815, 0.6, 0.014)
  },
  // Wide band windows between concrete fins
  ({ box, glass, shade }) => {
    box('#d8d5ce', 0, 0, 0.022, 1)
    box('#f6f3ec', 0.022, 0, 0.012, 1)
    box('#b9b6af', 0.09, 0.17, 0.86, 0.6)
    glass(0.105, 0.19, 0.83, 0.56)
    shade(0.105, 0.19, 0.83, 0.08)
    for (const x of [0.375, 0.65]) box('#5a5c5d', x, 0.19, 0.016, 0.56)
    box('#5a5c5d', 0.105, 0.6, 0.83, 0.014)
    box('#c9c5bc', 0.09, 0.77, 0.86, 0.02)
    box('#dedad2', 0, 0.94, 1, 0.01) // joint between panels
  },
  // One small window with white trim, on boarded walls
  ({ box, glass, shade }) => {
    for (let y = 0; y < 16; y++) {
      box('#d9d7d2', 0, y / 16, 1, 0.008)
      box('#f3f1ed', 0, y / 16 + 0.008, 1, 0.012)
    }
    box('#fffdf8', 0.29, 0.2, 0.42, 0.54)
    box('#c9c5bd', 0.33, 0.245, 0.34, 0.45)
    glass(0.345, 0.26, 0.31, 0.42)
    shade(0.345, 0.26, 0.31, 0.07)
    box('#f4f1ea', 0.345, 0.46, 0.31, 0.022)
    box('#f4f1ea', 0.49, 0.26, 0.018, 0.2)
    box('#aaa59b', 0.27, 0.74, 0.46, 0.02)
  },
]

/** The wall images as one stack. See-through pixels mean glass, which the shader makes reflect. */
export function createWallImages() {
  const data = new Uint8Array(SIZE * SIZE * 4 * DRAW.length)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = SIZE
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  const box = (color, x, y, w, h) => {
    ctx.fillStyle = color
    ctx.fillRect(x * SIZE, y * SIZE, w * SIZE, h * SIZE)
  }
  const glass = (x, y, w, h) => {
    ctx.clearRect(x * SIZE, y * SIZE, w * SIZE, h * SIZE)
    box('rgba(66, 80, 90, 0.5)', x, y, w, h)
  }
  const shade = (x, y, w, h) => { // the wall above shades the top of the glass
    ctx.clearRect(x * SIZE, y * SIZE, w * SIZE, h * SIZE)
    box('rgba(34, 42, 48, 0.62)', x, y, w, h)
  }
  DRAW.forEach((draw, layer) => {
    box('#ffffff', 0, 0, 1, 1)
    draw({ box, glass, shade })
    const image = ctx.getImageData(0, 0, SIZE, SIZE).data
    for (let y = 0; y < SIZE; y++) { // bottom row first
      data.set(image.subarray(y * SIZE * 4, (y + 1) * SIZE * 4), (layer * SIZE + SIZE - 1 - y) * SIZE * 4)
    }
  })
  const map = new THREE.DataArrayTexture(data, SIZE, SIZE, DRAW.length)
  map.format = THREE.RGBAFormat
  map.colorSpace = THREE.SRGBColorSpace
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.magFilter = THREE.LinearFilter
  map.minFilter = THREE.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.anisotropy = 4
  map.needsUpdate = true
  return map
}
