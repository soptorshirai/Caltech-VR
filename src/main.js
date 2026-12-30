import * as THREE from 'three'
import { VRButton } from 'three/addons/webxr/VRButton.js'
import { loadCampus } from './campus-data.js'
import { createWorld } from './world.js'
import { createPlayer } from './player.js'
import { createDesktopControls } from './desktop-controls.js'
import { createVRControls } from './vr-controls.js'
import { createStats } from './stats.js'

const $ = (id) => document.getElementById(id)
const FOV = 70
const LOOK_RANGE = 400 // meters

function createRenderer() {
  try {
    return new THREE.WebGLRenderer({ antialias: true })
  } catch (error) {
    const message = document.createElement('p')
    message.className = 'fatal'
    message.textContent = 'This browser could not start 3D graphics (WebGL).'
    document.body.append(message)
    throw error
  }
}

async function loadOrExplain() {
  try {
    return await loadCampus()
  } catch (error) {
    $('loading').textContent = 'The campus files could not be loaded. Try reloading the page.'
    throw error
  }
}

const renderer = createRenderer()
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
renderer.xr.enabled = true
renderer.xr.setReferenceSpaceType('local-floor')

const scene = new THREE.Scene()
const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 3000)
const world = createWorld(scene, await loadOrExplain())
const player = createPlayer(scene, camera, world)
const stats = createStats(renderer, $('stats'))
const desktop = createDesktopControls({
  canvas: renderer.domElement,
  player,
  world,
  onToggleHelp: () => ($('help').hidden = !$('help').hidden),
  onToggleStats: () => ($('stats').hidden = !$('stats').hidden),
})
const vr = createVRControls({ renderer, scene, player, world, statsPanel: stats.panel })

function fitWindow() {
  if (renderer.xr.isPresenting) return // the headset decides the size
  camera.fov = FOV
  camera.aspect = window.innerWidth / window.innerHeight
  camera.updateProjectionMatrix()
  renderer.setSize(window.innerWidth, window.innerHeight)
}
fitWindow()
$('loading').remove()
document.body.append(renderer.domElement, VRButton.createButton(renderer))
window.addEventListener('resize', fitWindow)

document.addEventListener('pointerlockchange', () => {
  $('crosshair').hidden = !desktop.isLocked()
})

renderer.xr.addEventListener('sessionstart', () => {
  desktop.setEnabled(false)
  $('ui').hidden = true
  player.enterVR()
  stats.restart()
})
renderer.xr.addEventListener('sessionend', () => {
  vr.stop()
  player.exitVR()
  desktop.setEnabled(true)
  $('ui').hidden = false
  fitWindow()
  stats.restart()
})

// Names the building in the middle of the view, to help check the map.
const lookFrom = new THREE.Vector3()
const lookTo = new THREE.Vector3()
let nextLook = 0
function updateLookLabel(time) {
  if (time < nextLook) return
  nextLook = time + 200
  camera.getWorldPosition(lookFrom)
  camera.getWorldDirection(lookTo).multiplyScalar(LOOK_RANGE).add(lookFrom)
  const building = world.trace(lookFrom, lookTo)?.building
  $('looking-at').hidden = !building
  if (!building) return
  const guess = building.source.startsWith('guess') ? ', a guess' : ''
  $('looking-at').textContent = `${building.name ?? 'Unnamed building'} (${building.height} m${guess})`
}

let lastTime = null
renderer.setAnimationLoop((time) => {
  // Limited, so a pause (such as a hidden tab) can't cause a big jump.
  const dt = lastTime === null ? 0 : Math.min(Math.max(time - lastTime, 0) / 1000, 0.1)
  lastTime = time

  if (renderer.xr.isPresenting) {
    if (player.updateVR()) vr.update()
  } else {
    desktop.update(dt)
    updateLookLabel(time)
  }
  world.update(player.headPosition(), time / 1000)
  renderer.render(scene, camera)
  stats.update(time)
})

// For automated tests and the browser console. Left out of published builds.
if (import.meta.env.DEV) window.campus = { renderer, scene, camera, player, world, stats }
