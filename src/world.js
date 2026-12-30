import * as THREE from 'three'
import { createBuildings } from './buildings.js'
import { createCollision } from './collision.js'
import { FENCE_OUTLINES } from './landmarks/gates.js'
import { LILY_POND_OUTLINES } from './landmarks/lily-ponds.js'
import { createLandmarks } from './landmarks/index.js'
import { createStreet } from './street.js'
import { createShadowMap, SUN } from './sun.js'
import { setSurroundings } from './surface.js'
import { createTerrain } from './terrain.js'
import { createTextPanel } from './text.js'
import { createTrees } from './trees.js'

const HORIZON = '#c9dcea'
const ZENITH = '#3f7fbf'
// On the lawn south of Beckman Auditorium, facing north toward it.
const START = { x: -21.3, z: -80, yaw: 0 }
const SIGN = { width: 2.1, height: 1.45, bottom: 0.8, x: 2.3, z: -4 } // relative to START

const SIGN_TEXT = [
  'Campus VR',
  'Left stick forward, or hold trigger: aim',
  'Let go: teleport',
  'Right stick left / right: turn',
  'X button: show or hide stats',
  'Map © OpenStreetMap contributors',
  'Not affiliated with Caltech',
].join('\n')

function createSky() {
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(2500, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        horizon: { value: new THREE.Color(HORIZON) },
        zenith: { value: new THREE.Color(ZENITH) },
      },
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 horizon;
        uniform vec3 zenith;
        varying vec3 vDir;
        void main() {
          float up = max(normalize(vDir).y, 0.0);
          gl_FragColor = vec4(mix(horizon, zenith, pow(up, 0.6)), 1.0);
          #include <colorspace_fragment>
        }`,
    }),
  )
  sky.frustumCulled = false
  sky.renderOrder = 1 // after the solid objects, so hidden sky pixels are skipped
  return sky
}

export function createWorld(scene, campus) {
  scene.fog = new THREE.Fog(HORIZON, 300, 1500)

  const terrain = createTerrain(campus, HORIZON, (groundAt) => {
    const shadows = createShadowMap(campus, groundAt)
    setSurroundings({ shadows, horizon: HORIZON, zenith: ZENITH })
    return shadows
  })
  const { heightAt } = terrain
  const sky = createSky()
  const trees = createTrees(campus, heightAt)
  const street = createStreet(campus, heightAt)
  const landmarks = createLandmarks(campus, heightAt)
  scene.add(terrain.group, trees.group, street.group, createBuildings(campus, heightAt), landmarks.group, sky)

  scene.add(new THREE.HemisphereLight('#dcecff', '#8a8468', 2))
  const sun = new THREE.DirectionalLight('#fff1d6', 2.2)
  sun.position.set(...SUN)
  scene.add(sun)

  const sign = createTextPanel({
    width: SIGN.width, height: SIGN.height, pxPerMeter: 480, fontPx: 48,
  })
  sign.setText(SIGN_TEXT)
  const signX = START.x + SIGN.x
  const signZ = START.z + SIGN.z
  sign.mesh.position.set(signX, heightAt(signX, signZ) + SIGN.bottom + SIGN.height / 2, signZ)
  sign.mesh.material.side = THREE.DoubleSide
  scene.add(sign.mesh)

  return {
    start: START,
    gates: landmarks.gates,
    heightAt,
    ...createCollision({ ...campus, barriers: [...FENCE_OUTLINES, ...LILY_POND_OUTLINES] }, heightAt),

    /** Call every frame with the viewer's position and the time in seconds. */
    update(viewerPosition, time) {
      sky.position.copy(viewerPosition) // so nobody can ever reach it
      trees.update(viewerPosition)
      street.update(viewerPosition)
      landmarks.update(viewerPosition, time)
      terrain.setTime(time % 3600)
    },
  }
}
