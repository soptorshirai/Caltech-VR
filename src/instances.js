import * as THREE from 'three'

/** Repeatable "random" number from 0 to 1, so things look the same every visit. */
export const random = (seed) => {
  const v = Math.sin(seed * 127.1) * 43758.5453
  return v - Math.floor(v)
}

/** Many copies of one shape in a single draw call. Items are { matrix, color }. */
export function createCopies(geometry, material, capacity) {
  const mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, capacity))
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, capacity) * 3), 3)
  mesh.frustumCulled = false // one mesh spans the campus, so it is always in view
  return {
    mesh,
    show(list) {
      list.forEach((t, i) => {
        mesh.instanceMatrix.array.set(t.matrix, i * 16)
        mesh.instanceColor.array.set(t.color, i * 3)
      })
      mesh.count = list.length
      mesh.visible = list.length > 0
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true
    },
  }
}
