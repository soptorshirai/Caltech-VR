import * as THREE from 'three'

const SNAP_ANGLE = THREE.MathUtils.degToRad(30)
const STICK_ON = 0.6 // the gap between on and off stops accidental repeats
const STICK_OFF = 0.3
const ARC_SPEED = 12 // m/s; higher reaches farther (about 16 m on flat ground)
const GRAVITY = -9.8
const ARC_STEPS = 40
const ARC_STEP_TIME = 0.05 // seconds

// Button numbers from the WebXR "xr-standard" gamepad layout
const TRIGGER = 0
const X_BUTTON = 4

const OK_COLOR = new THREE.Color('#38e08b')
const BAD_COLOR = new THREE.Color('#ff5a4d')

function createControllerModel() {
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.02, 0.12, 12).rotateX(-Math.PI / 2),
    new THREE.MeshLambertMaterial({ color: '#e8edf2' }),
  )
  return body
}

/** Left hand: teleport. Right hand: snap turn. */
export function createVRControls({ renderer, scene, player, world, statsPanel }) {
  const hands = {} // left / right -> { source, controller }

  for (const i of [0, 1]) {
    const controller = renderer.xr.getController(i)
    const model = createControllerModel()
    controller.add(model)
    player.rig.add(controller)

    let handedness = null
    controller.addEventListener('connected', ({ data }) => {
      if (!data.gamepad) return
      handedness = data.handedness
      hands[handedness] = { source: data, controller }
      if (handedness === 'left') controller.add(statsPanel)
    })
    controller.addEventListener('disconnected', () => {
      if (hands[handedness]?.controller === controller) delete hands[handedness]
      if (handedness === 'left') stopAiming()
      handedness = null
    })
  }

  const dots = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(0.025, 0),
    new THREE.MeshBasicMaterial({ fog: false }),
    ARC_STEPS,
  )
  dots.frustumCulled = false
  const marker = new THREE.Mesh(
    new THREE.RingGeometry(0.28, 0.36, 32).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: OK_COLOR, fog: false }),
  )
  dots.visible = marker.visible = false
  scene.add(dots, marker)

  const start = new THREE.Vector3()
  const velocity = new THREE.Vector3()
  const from = new THREE.Vector3()
  const to = new THREE.Vector3()
  const quat = new THREE.Quaternion()
  const matrix = new THREE.Matrix4()

  let aiming = false
  let target = null // where a teleport would land, or null if it isn't allowed
  let snapReady = true
  let xWasPressed = false

  function stopAiming() {
    aiming = false
    target = null
    dots.visible = marker.visible = false
  }

  function updateArc(controller) {
    controller.getWorldPosition(start)
    velocity.set(0, 0, -ARC_SPEED).applyQuaternion(controller.getWorldQuaternion(quat))

    target = null
    let count = 0
    from.copy(start)
    for (let i = 1; i <= ARC_STEPS; i++) {
      const t = i * ARC_STEP_TIME
      to.copy(start).addScaledVector(velocity, t)
      to.y += 0.5 * GRAVITY * t * t

      const hit = world.trace(from, to)
      if (hit) {
        if (hit.ground && world.isWalkable(hit.x, hit.z)) target = hit
        break
      }
      dots.setMatrixAt(count++, matrix.makeTranslation(to))
      from.copy(to)
    }

    dots.count = count
    dots.instanceMatrix.needsUpdate = true
    dots.material.color.copy(target ? OK_COLOR : BAD_COLOR)
    dots.visible = true
    marker.visible = target !== null
    if (target) marker.position.set(target.x, target.y + 0.02, target.z)
  }

  function updateTeleport(hand) {
    // three.js hides a controller while the headset can't track it.
    if (!hand || !hand.controller.visible) return stopAiming()

    const { buttons, axes } = hand.source.gamepad
    const xPressed = Boolean(buttons[X_BUTTON]?.pressed)
    if (xPressed && !xWasPressed) statsPanel.visible = !statsPanel.visible
    xWasPressed = xPressed

    const stickForward = -(axes[3] ?? 0)
    const held = buttons[TRIGGER]?.pressed || stickForward > (aiming ? STICK_OFF : STICK_ON)
    if (held) {
      aiming = true
      updateArc(hand.controller)
    } else if (aiming) {
      if (target) player.standAt(target.x, target.z)
      stopAiming()
    }
  }

  function updateSnapTurn(hand) {
    const x = hand?.source.gamepad.axes[2] ?? 0
    if (snapReady && Math.abs(x) > STICK_ON) {
      player.turn(-Math.sign(x) * SNAP_ANGLE)
      snapReady = false
    } else if (Math.abs(x) < STICK_OFF) {
      snapReady = true
    }
  }

  return {
    update() {
      updateSnapTurn(hands.right)
      updateTeleport(hands.left)
    },
    stop: stopAiming,
  }
}
