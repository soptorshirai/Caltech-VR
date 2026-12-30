import { createKit } from './kit.js'

const WALL = '#f1eadb'
const TILE = '#a5563d'
const RED = '#a3322c'
const STONE = '#cfc6b4'
const BRICK = '#96584a'

export function createFlemingHouse({ base }, heightAt) {
  const kit = createKit()
  const ground = (x, z) => heightAt(x, z) - base

  // Four ranges around the court
  kit.box(161.5, 172.5, -3.5, 7.35, 108, 144.6, WALL)
  kit.box(172.5, 182.7, -3.5, 7.35, 108, 118.8, WALL).box(185.3, 195.5, -3.5, 7.35, 108, 118.8, WALL)
  kit.box(182.7, 185.3, 3, 7.35, 108, 118.8, WALL) // over the way into the court; its place is a guess
  kit.floor(182.7, 185.3, 107.9, 119, ground, BRICK)
  kit.box(172.5, 195.5, -3.5, 7.35, 134.5, 144.6, WALL)
  kit.box(195.5, 205.8, -4.5, 8.15, 107.6, 134.5, WALL)
  kit.box(195.5, 205.8, -4.5, 9.85, 134.5, 144.6, WALL)
  kit.roof(160.7, 173.3, 107.2, 145.4, 7.35, 8.75, { axis: 'z', hips: [5, 5], color: TILE })
  kit.roof(166, 196, 107.2, 119.6, 7.36, 8.74, { hips: [0, 0], color: TILE, wall: WALL })
  kit.roof(166, 196, 133.7, 145.4, 7.36, 8.45, { hips: [0, 0], color: TILE, wall: WALL })
  kit.roof(194.7, 206.6, 102.8, 134.5, 8.15, 9.45, { axis: 'z', hips: [5, 0], color: TILE, wall: WALL })
  kit.roof(194.7, 206.6, 133.7, 145.4, 9.85, 11.25, { axis: 'z', hips: [4, 4], color: TILE })

  // North side: a room standing on columns, a low colonnade, and an entrance block
  kit.box(168.4, 179, 3.3, 7.35, 104.3, 108, WALL)
  kit.roof(167.7, 179.7, 103.5, 108, 7.37, 8.2, { hips: [2.2, 2.2], color: TILE })
  for (const x of [168.6, 172.1, 175.5, 178.6]) kit.column(x, 104.55, -0.5, 3.3, 0.2, STONE)
  const lean = (corners, color) => kit.faces([corners], color).faces([corners], '#5b4334', [0, -1, 0])
  lean([[179, 3.95, 108], [195.5, 3.95, 108], [195.5, 3.4, 105.1], [179, 3.4, 105.1]], TILE)
  for (let i = 0; i <= 6; i++) kit.column(182.2 + i * 2.1, 105.8, -0.5, 3.4, 0.18, STONE)
  kit.box(195.5, 205.8, 3.3, 8.15, 103.6, 107.6, WALL).box(195.5, 205.8, -1, 3.3, 103.6, 104, WALL)
  kit.floor(168.4, 205.8, 104.3, 108, ground, BRICK)

  const window = { w: 1, h: 1.5 }
  kit.face([161.5, 108], [161.5, 144.6]).windows({ count: 11, ys: [5.6], ...window })
    .windows({ count: 11, ys: [1.5], ...window, skip: [5] }).door(18.3, ground(160.9, 126.3), 'wood')
  kit.face([168.4, 108], [161.5, 108]).windows({ count: 2, ys: [1.5, 5.6], ...window })
  kit.face([179, 104.3], [168.4, 104.3]).windows({ count: 4, ys: [5.6], ...window })
  kit.face([195.5, 108], [179, 108]).windows({ count: 7, ys: [5.7], ...window })
    .windows({ count: 7, ys: [1.6], ...window, skip: [3, 4, 5] }).door(8.25, ground(187.2, 107.4), 'wood', { step: false })
  kit.face([179, 108], [168.4, 108]).windows({ count: 3, ys: [1.6], ...window })
  kit.face([205.8, 103.6], [195.5, 103.6]).windows({ count: 3, ys: [6], ...window })
  kit.face([205.8, 144.6], [205.8, 103.6]).windows({ count: 12, ys: [6], ...window })
  kit.face([205.8, 144.6], [205.8, 107.6]).windows({ count: 11, ys: [1.8], ...window })
  // Doorway with a stone surround, on the entrance block
  kit.face([205.8, 103.6], [195.5, 103.6])
    .panel(5.15, 1.7, 3, 3.6, STONE).panel(5.15, 3.6, 3.4, 0.35, STONE, 0.2).door(5.15, ground(200.6, 103), 'wood')

  // Court, with its red doors and window frames
  const [x0, x1, z0, z1] = [172.5, 195.5, 118.8, 134.5]
  const red = { ...window, frame: RED }
  const door = { w: 1.5, h: 2.6, frame: RED, glass: '#7d2a27' }
  kit.floor(x0, x1, z0, z1, ground, '#6f8a45')
  kit.floor(182.5, 185.5, z0, z1, (x, z) => ground(x, z) + 0.03, BRICK)
  kit.floor(x0, x1, 125, 128, (x, z) => ground(x, z) + 0.03, BRICK)
  kit.face([x0, z0], [x1, z0]).windows({ count: 7, ys: [5.7], ...red }).windows({ count: 7, ys: [1.6], ...red, skip: [3] })
  kit.face([x0, z1], [x0, z0]).windows({ count: 5, ys: [1.6, 5.7], ...red })
  kit.face([x1, z1], [x0, z1]).windows({ count: 7, ys: [5.7], ...red }).windows({ count: 5, ys: [1], ...door })
  kit.face([x1, z0], [x1, z1]).windows({ count: 5, ys: [6], ...red }).windows({ count: 4, ys: [1], ...door })
  lean([[x0, 4.45, z1], [x1, 4.45, z1], [x1, 3.75, 131.4], [x0, 3.75, 131.4]], TILE)
  lean([[x1, 4.45, z0], [x1, 4.45, z1], [192.4, 3.75, z1], [192.4, 3.75, z0]], TILE)
  for (let i = 0; i < 6; i++) kit.column(174.5 + i * 3.6, 131.8, -1.2, 3.75, 0.19, STONE)
  for (let i = 0; i < 4; i++) kit.column(192.8, 120.5 + i * 3.7, -1.2, 3.75, 0.19, STONE)
  for (const [x, z] of [[166.8, 118], [166.8, 135], [184, 113.4], [200.6, 116]]) {
    kit.box(x - 0.5, x + 0.5, 8, 10.4, z - 0.4, z + 0.4, WALL)
  }

  const mesh = kit.build('fleming-house')
  mesh.position.y = base
  return mesh
}
