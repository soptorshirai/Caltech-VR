const WALK_SPEED = 2.5 // m/s
const FAST_SPEED = 8
const KEY_TURN_SPEED = 1.8 // radians/s
const LOOK_SPEED = 0.0022 // radians per pixel
const MAX_PITCH = 1.5
const CLICK_SLOP = 5 // pixels of movement before a click counts as a drag

const MOVE_KEYS = new Set([
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'ShiftLeft', 'ShiftRight',
])

export function createDesktopControls({ canvas, player, world, onToggleHelp, onToggleStats }) {
  const keys = new Set()
  let enabled = true
  let drag = null
  const locked = () => document.pointerLockElement === canvas

  function look(dx, dy) {
    player.turn(-dx * LOOK_SPEED)
    const pitch = player.neck.rotation.x - dy * LOOK_SPEED
    player.neck.rotation.x = Math.min(MAX_PITCH, Math.max(-MAX_PITCH, pitch))
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (!enabled || locked() || e.button !== 0) return
    drag = { distance: 0 }
    canvas.setPointerCapture(e.pointerId)
  })
  canvas.addEventListener('pointermove', (e) => {
    if (!enabled) return
    if (locked()) return look(e.movementX, e.movementY)
    if (!drag) return
    drag.distance += Math.abs(e.movementX) + Math.abs(e.movementY)
    if (drag.distance > CLICK_SLOP) look(e.movementX, e.movementY)
  })
  canvas.addEventListener('pointerup', async () => {
    const wasClick = drag && drag.distance <= CLICK_SLOP
    drag = null
    if (!enabled || !wasClick) return
    try {
      await canvas.requestPointerLock()
    } catch {
      // Chrome refuses for about a second after Esc. Dragging still works.
    }
  })
  canvas.addEventListener('pointercancel', () => (drag = null))

  window.addEventListener('keydown', (e) => {
    if (!enabled || e.ctrlKey || e.metaKey || e.altKey) return
    if (MOVE_KEYS.has(e.code)) {
      keys.add(e.code)
      e.preventDefault()
    } else if (!e.repeat) {
      if (e.code === 'KeyR') {
        player.neck.rotation.x = 0
        player.reset()
      }
      if (e.code === 'KeyH') onToggleHelp()
      if (e.code === 'KeyF') onToggleStats()
    }
  })
  window.addEventListener('keyup', (e) => keys.delete(e.code))
  // Without this, switching windows with a key held down keeps you walking.
  window.addEventListener('blur', () => keys.clear())

  const axis = (plus, minus) =>
    Number(plus.some((k) => keys.has(k))) - Number(minus.some((k) => keys.has(k)))

  return {
    isLocked: locked,

    setEnabled(value) {
      enabled = value
      keys.clear()
      drag = null
      if (!value && locked()) document.exitPointerLock()
    },

    update(dt) {
      const turning = axis(['ArrowLeft'], ['ArrowRight'])
      if (turning) player.turn(turning * KEY_TURN_SPEED * dt)

      const ahead = axis(['KeyW', 'ArrowUp'], ['KeyS', 'ArrowDown'])
      const side = axis(['KeyD'], ['KeyA'])
      if (!ahead && !side) return

      const fast = keys.has('ShiftLeft') || keys.has('ShiftRight')
      const step = ((fast ? FAST_SPEED : WALK_SPEED) * dt) / Math.hypot(ahead, side)
      const yaw = player.headYaw()
      const dx = (-Math.sin(yaw) * ahead + Math.cos(yaw) * side) * step
      const dz = (-Math.cos(yaw) * ahead - Math.sin(yaw) * side) * step

      // One axis at a time, so you slide along walls instead of sticking.
      let { x, z } = player.headPosition()
      // If you are already somewhere blocked (you can physically step into a wall
      // in VR, then exit), any move is allowed, so you can't get trapped.
      const free = !world.isWalkable(x, z)
      if (free || world.isWalkable(x + dx, z)) x += dx
      if (free || world.isWalkable(x, z + dz)) z += dz
      player.standAt(x, z)
    },
  }
}
