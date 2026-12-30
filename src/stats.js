import { createTextPanel } from './text.js'

// Project limits for Quest 3, counting both eyes.
export const LIMITS = { fps: 72, triangles: 1_000_000, drawCalls: 200 }
const UPDATE_EVERY = 500 // ms

/** Performance readout: HTML on desktop, a panel on the left controller in VR. */
export function createStats(renderer, element) {
  const panel = createTextPanel({ width: 0.2, height: 0.1, pxPerMeter: 2000, fontPx: 27 })
  panel.mesh.position.set(0, 0.1, -0.04)
  panel.mesh.rotation.x = -0.5
  panel.mesh.name = 'stats'

  let frames = 0
  let since = null
  let last = null
  let slowest = 0

  return {
    panel: panel.mesh,
    latest: null,

    restart() {
      since = last = null
      frames = slowest = 0
    },

    /** Call right after rendering. `time` is in milliseconds. */
    update(time) {
      if (since === null) {
        since = last = time
        return
      }
      frames++
      slowest = Math.max(slowest, time - last)
      last = time
      if (time - since < UPDATE_EVERY) return

      // Always report the two-eye cost, even on desktop where one view is drawn.
      const views = renderer.xr.isPresenting ? renderer.xr.getCamera().cameras.length || 1 : 1
      const bothEyes = 2 / views
      const fps = Math.round((frames * 1000) / (time - since))
      const triangles = renderer.info.render.triangles * bothEyes
      const drawCalls = renderer.info.render.calls * bothEyes
      this.latest = { fps, slowest, triangles, drawCalls, views }

      const overBudget = triangles > LIMITS.triangles || drawCalls > LIMITS.drawCalls
      const text = [
        `FPS        ${fps}  (goal ${LIMITS.fps}+)`,
        `Slowest    ${slowest.toFixed(1)} ms`,
        `Triangles  ${triangles.toLocaleString('en-US')}  (max 1M)`,
        `Draw calls ${drawCalls}  (max ${LIMITS.drawCalls})`,
      ]
      element.textContent = [...text, 'Counts are for both eyes'].join('\n')
      element.classList.toggle('over', overBudget)
      if (renderer.xr.isPresenting && panel.mesh.visible) {
        panel.setText(text.map((l) => l.replace(/\s{2,}/g, '  ')).join('\n'), {
          bg: overBudget || fps < LIMITS.fps ? '#8c1914' : '#101820',
        })
      }

      since = time
      frames = slowest = 0
    },
  }
}
