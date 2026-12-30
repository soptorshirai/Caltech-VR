// Ground shapes shared by the landmark plans and models. No three.js here,
// because the data script uses them too.

/** Start and end of each opening in a row of arches. */
export function arcadeOpenings({ from, to, count, open }) {
  const step = (to - from) / count
  return Array.from({ length: count }, (_, i) => {
    const middle = from + step * (i + 0.5)
    return [middle - open / 2, middle + open / 2]
  })
}

export const rect = (x0, x1, z0, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]

/** Blocks as [x0, x1, z0, z1, y0, y1], turned into solids. */
export const blocks = (base, list) =>
  list.map(([x0, x1, z0, z1, y0, y1]) => ({
    y0: base + y0, y1: base + y1, polygons: [[rect(x0, x1, z0, z1)]],
  }))

/** The piers left standing between arches, for a wall along x or z. */
export function piers(arcade, axis, side0, side1, y0, y1) {
  const edges = [arcade.from, ...arcadeOpenings(arcade).flat(), arcade.to]
  const out = []
  for (let i = 0; i < edges.length; i += 2) {
    out.push(axis === 'x' ? [edges[i], edges[i + 1], side0, side1, y0, y1] : [side0, side1, edges[i], edges[i + 1], y0, y1])
  }
  return out
}
