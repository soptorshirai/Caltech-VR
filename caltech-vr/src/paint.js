import * as THREE from 'three'

/**
 * Gives a geometry vertex colors, so that shapes in different colors can be
 * merged into one draw call. `colorAt` gets the height of each corner.
 */
export function paint(geometry, colorAt) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry
  g.deleteAttribute('uv')
  const { position } = g.attributes
  const colors = new Float32Array(position.count * 3)
  for (let i = 0; i < position.count; i++) colorAt(position.getY(i)).toArray(colors, i * 3)
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  return g
}
