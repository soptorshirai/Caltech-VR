// Leaf clusters on the crowns of trees and shrubs, as shading only.
import * as THREE from 'three'
import { createRandom } from './surface.js'

const SIZE = 256
let map = null

function createLeafImage() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = SIZE
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  const random = createRandom(11)
  ctx.fillStyle = '#484848'
  ctx.fillRect(0, 0, SIZE, SIZE)
  for (let i = 0; i < 2600; i++) {
    const [x, y, turn] = [random() * SIZE, random() * SIZE, random() * Math.PI]
    const tone = Math.round(60 + (i / 2600) * 70 + random() * 75) // later leaves lie on top, in more light
    ctx.fillStyle = `rgb(${tone},${tone},${tone})`
    for (const ox of [0, x < SIZE / 2 ? SIZE : -SIZE]) {
      for (const oy of [0, y < SIZE / 2 ? SIZE : -SIZE]) { // again at the far edges, so it repeats
        ctx.beginPath()
        ctx.ellipse(x + ox, y + oy, 7, 3.4, turn, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  }
  const image = ctx.getImageData(0, 0, SIZE, SIZE).data
  const data = new Uint8Array(SIZE * SIZE)
  for (let i = 0; i < data.length; i++) data[i] = image[i * 4]
  const texture = new THREE.DataTexture(data, SIZE, SIZE, THREE.RedFormat)
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.magFilter = THREE.LinearFilter
  texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.needsUpdate = true
  return texture
}

/**
 * Adds the `leaf` attribute: a place on the leaf image, and whether there are leaves.
 * Each triangle gets the image straight on, from the side it faces most.
 * `crown` is [x, y, z, height], and without it nothing gets leaves.
 */
export function addLeaves(geometry, crown = null, repeats = 1) {
  const p = geometry.attributes.position
  const out = new Float32Array(p.count * 3)
  const [a, b, c, n] = [0, 0, 0, 0].map(() => new THREE.Vector3())
  for (let i = 0; crown && i < p.count; i += 3) {
    const corners = [a, b, c].map((v, k) => {
      v.fromBufferAttribute(p, i + k)
      return v.set(v.x - crown[0], (v.y - crown[1]) / crown[3], v.z - crown[2])
    })
    n.subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a))
    const [nx, ny, nz] = [n.x, n.y, n.z].map(Math.abs)
    corners.forEach(({ x, y, z }, k) => {
      const [u, v] = ny > nx && ny > nz ? [x, z] : nx > nz ? [z, y] : [x, y]
      out.set([u * repeats, v * repeats, 1], (i + k) * 3)
    })
  }
  geometry.setAttribute('leaf', new THREE.BufferAttribute(out, 3))
  return geometry
}

export function createLeafMaterial(side = THREE.FrontSide) {
  map ??= createLeafImage()
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side })
  material.onBeforeCompile = (shader) => {
    shader.uniforms.leafMap = { value: map }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 leaf;\nvarying vec3 vLeaf;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLeaf = leaf;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D leafMap;\nvarying vec3 vLeaf;')
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
        diffuseColor.rgb *= mix(1.0, texture2D(leafMap, vLeaf.xy).r * 2.1, vLeaf.z);`)
  }
  return material
}
