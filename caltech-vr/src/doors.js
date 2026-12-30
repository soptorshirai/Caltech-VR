// Shapes of doors, shared by the plain buildings and the landmark models.

const BAY = 3.6 // meters of wall per window
const MIN_WINDOW_WALL = 2.4

/** How many windows fit side by side on a wall. Doors take the place of one. */
export const bayCount = (length) =>
  length >= MIN_WINDOW_WALL ? Math.round(length / BAY) || 1 : 0

/** Outer size of each kind of door, frame included. */
export const DOOR_SIZES = {
  glass: { width: 2.5, height: 3 },
  wood: { width: 2.4, height: 2.8 },
  house: { width: 1.3, height: 2.25 },
}

const STONE = '#cfc6b4'
const METAL = '#2c3034'
const GLASS = '#60757f'
const STEEL = '#c9ccce'
const HOUSE_COLORS = ['#7b3b32', '#3f5a4c', '#36506b', '#6b4a33', '#4a4a4c']

/**
 * A door as boxes [left, right, bottom, top, back, front, color], in meters.
 * Left and right are measured from the middle, back and front from the wall.
 */
export function doorBoxes(style, { seed = 0, canopy = true, step = true } = {}) {
  const { width, height } = DOOR_SIZES[style]
  const half = width / 2
  const both = (x0, x1, ...rest) => [[x0, x1, ...rest], [-x1, -x0, ...rest]]

  if (style === 'house') {
    const color = HOUSE_COLORS[seed % HOUSE_COLORS.length]
    const inner = half - 0.13
    return [
      ...both(inner, half, -0.1, height, 0, 0.09, '#f1ede4'),
      [-inner, inner, height - 0.13, height, 0, 0.09, '#f1ede4'],
      [-inner, inner, 0, height - 0.13, 0, 0.05, color],
      [-inner + 0.2, inner - 0.2, 1.45, 1.9, 0, 0.065, GLASS],
      [inner - 0.17, inner - 0.1, 0.95, 1.05, 0, 0.12, '#c8a45a'],
      [-half - 0.15, half + 0.15, -0.6, 0.05, 0, 0.9, '#b5afa4'], // step
    ]
  }

  const jamb = 0.28
  const inner = half - jamb
  const lintel = height - 0.3
  const boxes = [
    ...both(inner, half, -0.5, height, 0, 0.16, STONE),
    [-inner, inner, lintel, height, 0, 0.16, STONE],
  ]
  if (step) boxes.push([-half - 0.1, half + 0.1, -0.6, 0.05, 0, 1.1, '#b9b3a7'])
  if (style === 'glass') {
    boxes.push(
      [-inner, inner, 0, lintel, 0, 0.05, METAL],
      [-inner + 0.08, inner - 0.08, 2.3, lintel - 0.08, 0, 0.07, GLASS],
      ...both(0.06, inner - 0.08, 0.25, 2.18, 0, 0.07, GLASS),
      ...both(0.05, 0.1, 0.8, 1.45, 0, 0.15, STEEL),
    )
    if (canopy) boxes.push([-half - 0.35, half + 0.35, height + 0.12, height + 0.26, 0, 1.2, '#8b8780'])
  } else {
    boxes.push(
      [-inner, inner, 0, lintel, 0, 0.05, '#5d3f2b'],
      [-0.015, 0.015, 0, lintel, 0, 0.06, '#33231a'],
      ...both(0.16, inner - 0.14, 0.2, 1, 0, 0.075, '#6f4c34'),
      ...both(0.16, inner - 0.14, 1.2, lintel - 0.15, 0, 0.075, '#6f4c34'),
      ...both(0.05, 0.1, 0.95, 1.2, 0, 0.13, '#c8a45a'),
    )
  }
  return boxes
}
