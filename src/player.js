import * as THREE from 'three'

export const EYE_HEIGHT = 1.65 // meters, desktop only. In VR the headset sets it.
const UP = new THREE.Vector3(0, 1, 0)

/**
 * rig (position on the ground + turning) > neck (desktop eye height + looking
 * up/down) > camera. App code moves the rig and never touches the camera,
 * because in VR the headset controls it.
 */
export function createPlayer(scene, camera, world) {
  const rig = new THREE.Group()
  const neck = new THREE.Group()
  rig.add(neck)
  neck.add(camera)
  scene.add(rig)

  const head = new THREE.Vector3()
  const forward = new THREE.Vector3()
  const quat = new THREE.Quaternion()

  function headPosition() {
    return camera.getWorldPosition(head)
  }

  function headYaw() {
    forward.set(0, 0, -1).applyQuaternion(camera.getWorldQuaternion(quat))
    return Math.atan2(-forward.x, -forward.z)
  }

  /** Moves the rig so that the viewer's head ends up above (x, z). */
  function moveHeadTo(x, z) {
    const h = headPosition()
    rig.position.x += x - h.x
    rig.position.z += z - h.z
    rig.updateMatrixWorld(true)
  }

  /** Same, and puts the viewer's feet on the ground there. */
  function standAt(x, z) {
    rig.position.y = world.heightAt(x, z)
    moveHeadTo(x, z)
  }

  /** Turns around the viewer's head, not around the middle of their room. */
  function turn(radians) {
    const { x, z } = headPosition()
    rig.rotateOnWorldAxis(UP, radians)
    rig.updateMatrixWorld(true)
    moveHeadTo(x, z)
  }

  function place({ x, z, yaw }) {
    turn(yaw - headYaw())
    standAt(x, z)
  }

  function setDesktopPose() {
    camera.position.set(0, 0, 0)
    camera.quaternion.identity()
    neck.position.y = EYE_HEIGHT
    neck.rotation.x = 0
    rig.updateMatrixWorld(true)
  }

  setDesktopPose()
  place(world.start)

  let pendingPlace = null

  return {
    rig,
    neck,
    headPosition,
    headYaw,
    standAt,
    turn,
    reset: () => place(world.start),

    enterVR() {
      // Continue from the same spot, once the headset has reported a position.
      const { x, z } = headPosition()
      pendingPlace = { x, z, yaw: headYaw() }
      neck.position.y = 0
      neck.rotation.x = 0
      rig.updateMatrixWorld(true)
    },

    /** Call every VR frame. Returns true once the headset position is known. */
    updateVR() {
      if (pendingPlace) {
        if (camera.position.lengthSq() === 0) return false
        place(pendingPlace)
        pendingPlace = null
      }
      return true
    },

    exitVR() {
      const { x, z } = headPosition()
      const spot = pendingPlace ?? { x, z, yaw: headYaw() }
      pendingPlace = null
      setDesktopPose()
      place(spot)
    },
  }
}
