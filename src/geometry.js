// Small 2D helpers. Points are [x, z] in meters: x = east, z = south.

export function insideRing([x, z], ring) {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[i]
    const [bx, bz] = ring[j]
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside
  }
  return inside
}

/** A polygon is [outer ring, ...holes]. */
export const insidePolygon = (p, polygon) =>
  insideRing(p, polygon[0]) && !polygon.slice(1).some((hole) => insideRing(p, hole))

export function distanceToSegment([x, z], [ax, az], [bx, bz]) {
  const dx = bx - ax
  const dz = bz - az
  const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)))
  return Math.hypot(x - ax - t * dx, z - az - t * dz)
}

export function distanceToEdges(p, polygon) {
  let best = Infinity
  for (const ring of polygon) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      best = Math.min(best, distanceToSegment(p, ring[j], ring[i]))
    }
  }
  return best
}

export function boundsOf(points) {
  const xs = points.map((p) => p[0])
  const zs = points.map((p) => p[1])
  return [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)]
}

/** Signed area. The sign gives the direction the ring runs in. */
export function ringArea(ring) {
  let sum = 0
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    sum += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1]
  }
  return sum / 2
}

/** Rounds to centimeters, then drops repeated points and points on straight lines. */
export function cleanRing(ring) {
  let points = ring.map(([x, z]) => [Math.round(x * 100) / 100, Math.round(z * 100) / 100])
  points = points.filter((p, i) => {
    const prev = points[(i + points.length - 1) % points.length]
    return Math.hypot(p[0] - prev[0], p[1] - prev[1]) > 0.05
  })
  return points.filter((p, i) => {
    const prev = points[(i + points.length - 1) % points.length]
    const next = points[(i + 1) % points.length]
    return distanceToSegment(p, prev, next) > 0.02
  })
}

/** Rectangles covering a line at a given width, extended a little at both ends. */
export function corridor(points, width, extend) {
  const half = width / 2
  const out = []
  for (let i = 1; i < points.length; i++) {
    const [ax, az] = points[i - 1]
    const [bx, bz] = points[i]
    const length = Math.hypot(bx - ax, bz - az)
    if (length < 0.01) continue
    const ux = (bx - ax) / length
    const uz = (bz - az) / length
    // Inner joints overlap by half a width so corners have no gaps.
    const e0 = i === 1 ? extend : half
    const e1 = i === points.length - 1 ? extend : half
    const a = [ax - ux * e0, az - uz * e0]
    const b = [bx + ux * e1, bz + uz * e1]
    const ring = [
      [a[0] - uz * half, a[1] + ux * half],
      [b[0] - uz * half, b[1] + ux * half],
      [b[0] + uz * half, b[1] - ux * half],
      [a[0] + uz * half, a[1] - ux * half],
    ]
    out.push([[...ring, ring[0]]])
  }
  return out
}

export function quantile(sorted, q) {
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))]
}
