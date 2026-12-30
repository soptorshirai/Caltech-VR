// Downloads and decodes the raw data. Everything is cached in data-cache/,
// so running the script again doesn't contact the servers.
import fs from 'node:fs/promises'
import path from 'node:path'
import { fromUrl } from 'geotiff'
import { createLazPerf } from 'laz-perf'
import proj4 from 'proj4'

const CACHE = path.resolve(import.meta.dirname, '../data-cache')
const USER_AGENT = 'campus-vr-build-script/1.0'
const OVERPASS_URL = 'https://overpass-api.de/api/interpreter'
const LIDAR_URL = 'https://s3-us-west-2.amazonaws.com/usgs-lidar-public/CA_LosAngeles_1_B23'
const DEM_URL =
  'https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/1m/Projects/CA_LosAngeles_B23/TIFF/USGS_1M_11_x39y378_CA_LosAngeles_B23.tif'
// Level 11 of the lidar tree has a point about every meter, plenty for roofs.
const LIDAR_DEPTH = 11

const MERCATOR_RADIUS = 6378137
const UTM11 = '+proj=utm +zone=11 +datum=NAD83 +units=m +no_defs'

async function cached(name, load) {
  const file = path.join(CACHE, name)
  try {
    return await fs.readFile(file)
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  const data = await load()
  await fs.mkdir(path.dirname(file), { recursive: true })
  await fs.writeFile(file, data)
  return data
}

async function download(url, options = {}) {
  let failure
  for (let attempt = 0; attempt < 4; attempt++) {
    if (attempt) await new Promise((r) => setTimeout(r, 2000 * attempt))
    try {
      const res = await fetch(url, {
        ...options,
        headers: { 'User-Agent': USER_AGENT, ...options.headers },
        signal: AbortSignal.timeout(90_000),
      })
      if (res.ok) return Buffer.from(await res.arrayBuffer())
      failure = new Error(`HTTP ${res.status} from ${url}`)
      if (res.status < 500 && res.status !== 429) break
    } catch (error) {
      failure = error
    }
  }
  throw failure
}

/** Runs `task` on every item, a few at a time. */
async function parallel(items, limit, task) {
  const queue = [...items]
  await Promise.all(
    Array.from({ length: limit }, async () => {
      while (queue.length) await task(queue.shift())
    }),
  )
}

export async function loadOsm({ south, west, north, east }) {
  const box = `${south},${west},${north},${east}`
  const query = `[out:json][timeout:80];
    (way(${box}); relation(${box})[type=multipolygon];);
    out body; >; out skel qt;`
  const data = await cached('osm.json', () =>
    download(OVERPASS_URL, { method: 'POST', body: new URLSearchParams({ data: query }) }),
  )
  return JSON.parse(data)
}

/** Doors marked on the map, as [lon, lat]. */
export async function loadEntrances({ south, west, north, east }) {
  const query = `[out:json][timeout:80];node["entrance"](${south},${west},${north},${east});out body;`
  const data = await cached('entrances.json', () =>
    download(OVERPASS_URL, { method: 'POST', body: new URLSearchParams({ data: query }) }),
  )
  return JSON.parse(data).elements.map((e) => [e.lon, e.lat])
}

/** Street lamps, bicycle racks, signs and similar single points, as { lon, lat, tags }. */
export async function loadFeatures({ south, west, north, east }) {
  const area = `(${south},${west},${north},${east})`
  const query = `[out:json][timeout:80];(node["highway"~"^(street_lamp|stop|traffic_signals)$"]${area};
    node["amenity"="bicycle_parking"]${area};node["barrier"="bollard"]${area};);out body;`
  const data = await cached('features.json', () =>
    download(OVERPASS_URL, { method: 'POST', body: new URLSearchParams({ data: query }) }),
  )
  return JSON.parse(data).elements
}

/** 1 m ground elevation. Returns elevation(lon, lat) in meters. */
export async function loadElevation({ south, west, north, east }) {
  const corners = [[west, south], [west, north], [east, south], [east, north]]
    .map((c) => proj4(UTM11, c))
  const x0 = Math.floor(Math.min(...corners.map((c) => c[0]))) - 5
  const x1 = Math.ceil(Math.max(...corners.map((c) => c[0]))) + 5
  const y0 = Math.floor(Math.min(...corners.map((c) => c[1]))) - 5
  const y1 = Math.ceil(Math.max(...corners.map((c) => c[1]))) + 5

  const raw = await cached('elevation.json', async () => {
    const image = await (await fromUrl(DEM_URL)).getImage()
    const [left, top] = image.getOrigin()
    const [resX, resY] = image.getResolution()
    if (Math.abs(resX - 1) > 0.01 || Math.abs(resY + 1) > 0.01) {
      throw new Error(`Expected 1 m elevation cells, got ${resX} x ${resY}`)
    }
    const c0 = Math.floor(x0 - left)
    const r0 = Math.floor(top - y1)
    const width = x1 - x0
    const height = y1 - y0
    const [data] = await image.readRasters({ window: [c0, r0, c0 + width, r0 + height] })
    return JSON.stringify({ left: left + c0, top: top - r0, width, height, data: [...data] })
  })
  const { left, top, width, height, data } = JSON.parse(raw)

  return (lon, lat) => {
    const [x, y] = proj4(UTM11, [lon, lat])
    const cx = x - left - 0.5
    const cy = top - y - 0.5
    const i = Math.min(width - 2, Math.max(0, Math.floor(cx)))
    const j = Math.min(height - 2, Math.max(0, Math.floor(cy)))
    const u = cx - i
    const v = cy - j
    const at = (a, b) => data[b * width + a]
    const h =
      (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) +
      (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v
    if (!(h > 100 && h < 400)) throw new Error(`Implausible elevation ${h} at ${lon},${lat}`)
    return h
  }
}

/** Calls onPoint(lon, lat, elevation, classification, echo number, echoes) for each lidar point. */
export async function readLidar({ south, west, north, east }, onPoint) {
  const [x0, y0] = proj4('EPSG:3857', [west, south])
  const [x1, y1] = proj4('EPSG:3857', [east, north])
  const get = (file) =>
    cached(path.join('lidar', file.replaceAll('/', '_')), () => download(`${LIDAR_URL}/${file}`))

  const { bounds } = JSON.parse(await get('ept.json'))
  const size = bounds[3] - bounds[0]
  const nodes = []

  async function walk(file) {
    const hierarchy = JSON.parse(await get(`ept-hierarchy/${file}.json`))
    const deeper = []
    for (const [key, count] of Object.entries(hierarchy)) {
      const [d, i, j] = key.split('-').map(Number)
      const cell = size / 2 ** d
      const left = bounds[0] + i * cell
      const bottom = bounds[1] + j * cell
      const overlaps = left < x1 && left + cell > x0 && bottom < y1 && bottom + cell > y0
      if (d > LIDAR_DEPTH || !overlaps) continue
      if (count === -1 && key !== file) deeper.push(key)
      else if (count > 0) nodes.push(key)
    }
    await parallel(deeper, 8, walk)
  }
  await walk('0-0-0-0')
  console.log(`Lidar: reading ${nodes.length} tiles`)

  const laz = await createLazPerf()
  await parallel(nodes, 12, async (key) => {
    const file = await get(`ept-data/${key}.laz`)
    const filePtr = laz._malloc(file.length)
    laz.HEAPU8.set(file, filePtr)
    const reader = new laz.LASZip()
    reader.open(filePtr, file.length)
    const pointPtr = laz._malloc(reader.getPointLength())
    if (reader.getPointFormat() > 5) throw new Error('Unexpected lidar point format')
    const scale = [131, 139, 147].map((o) => file.readDoubleLE(o))
    const offset = [155, 163, 171].map((o) => file.readDoubleLE(o))
    const count = reader.getCount()
    for (let i = 0; i < count; i++) {
      reader.getPoint(pointPtr)
      const view = new DataView(laz.HEAPU8.buffer, pointPtr)
      const x = view.getInt32(0, true) * scale[0] + offset[0]
      const y = view.getInt32(4, true) * scale[1] + offset[1]
      if (x < x0 || x > x1 || y < y0 || y > y1) continue
      const z = view.getInt32(8, true) * scale[2] + offset[2]
      const lon = ((x / MERCATOR_RADIUS) * 180) / Math.PI
      const lat = (Math.atan(Math.sinh(y / MERCATOR_RADIUS)) * 180) / Math.PI
      const echo = view.getUint8(14)
      onPoint(lon, lat, z, view.getUint8(15) & 31, echo & 7, (echo >> 3) & 7)
    }
    laz._free(pointPtr)
    laz._free(filePtr)
    reader.delete()
  })
}
