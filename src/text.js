import * as THREE from 'three'

/**
 * Text on a flat panel. HTML is invisible in immersive VR, so all in-world
 * text goes through this. `width` and `height` are in meters.
 */
export function createTextPanel({ width, height, pxPerMeter, fontPx, background = '#101820' }) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(width * pxPerMeter)
  canvas.height = Math.round(height * pxPerMeter)
  const ctx = canvas.getContext('2d')

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4

  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({ map: texture, fog: false }),
  )

  function setText(text, { color = '#ffffff', bg = background } = {}) {
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.fillStyle = color
    ctx.font = `600 ${fontPx}px system-ui, sans-serif`
    ctx.textBaseline = 'middle'
    const lines = text.split('\n')
    const lineHeight = fontPx * 1.35
    const top = canvas.height / 2 - ((lines.length - 1) * lineHeight) / 2
    lines.forEach((line, i) => ctx.fillText(line, fontPx * 0.8, top + i * lineHeight))
    texture.needsUpdate = true
  }

  return { mesh, setText }
}
