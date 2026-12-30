// Finds individual trees in the lidar: each local high point of the canopy is
// a tree, and every canopy cell belongs to the nearest one.

const MIN_HEIGHT = 3
const MAX_HEIGHT = 45
const MIN_CROWN_CELLS = 4 // 1 m cells; drops lamp posts and signs
const MIN_LEAFINESS = 0.15 // share of pulses with several echoes; solid things have few

export function createCanopy({ minX, maxX, minZ, maxZ }) {
  const cols = maxX - minX
  const rows = maxZ - minZ
  const top = new Float32Array(cols * rows)
  const pulses = new Uint16Array(cols * rows)
  const leafy = new Uint16Array(cols * rows)
  const cell = (x, z) => {
    const c = Math.floor(x - minX)
    const r = Math.floor(z - minZ)
    return c < 0 || r < 0 || c >= cols || r >= rows ? -1 : r * cols + c
  }

  return {
    /** Records a first echo at a height above ground. */
    add(x, z, height, echoes) {
      const i = cell(x, z)
      if (i < 0 || height > MAX_HEIGHT) return
      top[i] = Math.max(top[i], height)
      if (height > MIN_HEIGHT) {
        pulses[i]++
        if (echoes > 1) leafy[i]++
      }
    },

    /** isBuilding(x, z) skips roofs; canPlant(x, z) keeps trunks off paths and water. */
    findTrees(isBuilding, canPlant) {
      const smooth = new Float32Array(cols * rows)
      for (let r = 1; r < rows - 1; r++) {
        for (let c = 1; c < cols - 1; c++) {
          const i = r * cols + c
          if (top[i] < MIN_HEIGHT || isBuilding(minX + c + 0.5, minZ + r + 0.5)) continue
          let sum = 0
          for (const j of [-cols - 1, -cols, -cols + 1, -1, 0, 1, cols - 1, cols, cols + 1]) sum += top[i + j]
          smooth[i] = Math.max(0.01, sum / 9)
        }
      }

      const peaks = []
      for (let r = 5; r < rows - 5; r++) {
        for (let c = 5; c < cols - 5; c++) {
          const h = smooth[r * cols + c]
          if (h < MIN_HEIGHT * 0.6) continue
          const reach = Math.min(5, Math.max(2, Math.round(1 + h * 0.18)))
          let highest = true
          for (let dr = -reach; dr <= reach && highest; dr++) {
            for (let dc = -reach; dc <= reach; dc++) {
              const other = smooth[(r + dr) * cols + c + dc]
              if (other > h || (other === h && (dr < 0 || (dr === 0 && dc < 0)))) {
                highest = false
                break
              }
            }
          }
          if (highest) peaks.push({ c, r, height: 0, cells: 0, sumX: 0, sumZ: 0, pulses: 0, leafy: 0 })
        }
      }

      const lookup = new Map()
      const key = (c, r) => `${c >> 4},${r >> 4}`
      for (const p of peaks) {
        if (!lookup.has(key(p.c, p.r))) lookup.set(key(p.c, p.r), [])
        lookup.get(key(p.c, p.r)).push(p)
      }
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const i = r * cols + c
          if (!smooth[i]) continue
          let best = null
          let bestDistance = 10
          for (let a = -1; a <= 1; a++) {
            for (let b = -1; b <= 1; b++) {
              for (const p of lookup.get(`${(c >> 4) + a},${(r >> 4) + b}`) ?? []) {
                const d = Math.hypot(p.c - c, p.r - r)
                if (d < bestDistance) [best, bestDistance] = [p, d]
              }
            }
          }
          if (!best) continue
          best.cells++
          best.sumX += c + 0.5
          best.sumZ += r + 0.5
          best.height = Math.max(best.height, top[i])
          best.pulses += pulses[i]
          best.leafy += leafy[i]
        }
      }

      const trees = []
      for (const p of peaks) {
        if (p.cells < MIN_CROWN_CELLS || p.leafy / p.pulses < MIN_LEAFINESS) continue
        const spot = nearestSpot(minX + p.sumX / p.cells, minZ + p.sumZ / p.cells, canPlant)
        if (!spot) continue
        trees.push({ x: spot[0], z: spot[1], height: p.height, radius: Math.sqrt(p.cells / Math.PI) })
      }
      return trees
    },
  }
}

function nearestSpot(x, z, allowed) {
  for (let distance = 0; distance <= 4; distance += 0.5) {
    const tries = distance ? 12 : 1
    for (let i = 0; i < tries; i++) {
      const a = (i / tries) * 2 * Math.PI
      const p = [x + Math.cos(a) * distance, z + Math.sin(a) * distance]
      if (allowed(...p)) return p
    }
  }
  return null
}
