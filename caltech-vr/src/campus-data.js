// Loads the files made by `npm run data`. No map servers are contacted here.
async function get(file) {
  const res = await fetch(`${import.meta.env.BASE_URL}data/${file}`)
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${file}`)
  return res
}

export async function loadCampus() {
  const [campus, heights] = await Promise.all([
    get('campus.json').then((r) => r.json()),
    get('terrain.bin').then((r) => r.arrayBuffer()),
  ])
  const { cols, rows, unit } = campus.terrain
  const raw = new Int16Array(heights)
  if (raw.length !== cols * rows) throw new Error('terrain.bin does not match campus.json')
  return { ...campus, heights: Float32Array.from(raw, (v) => v * unit) }
}
