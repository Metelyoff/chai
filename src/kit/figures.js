import { splitSentences } from '../engine/sentences.js'
import { frames } from './flow/frames.js'

/** @typedef {import('./types.js').Figure} Figure */
/** @typedef {import('./flow/frames.js').Point} Point */

/** Two points closer than this, in field units, cannot be two stars on any screen. */
export const MIN_GAP = 9
/** A figure of fewer points is not a picture. */
const MIN_POINTS = 4
/** The camera should not fly for fewer stars than this. */
const MIN_IN_FRAME = 3
/**
 * The boards of the smallest screens the app supports (320 × 568 and 568 × 320), and the smallest
 * star a finger hits: the usual board, and the low one a board laid over the scene gets sideways.
 */
export const SMALLEST = {
  star: 56,
  boxes: [
    { width: 286, height: 280 },
    { width: 392, height: 228 },
  ],
}
const LANGS = /** @type {const} */ (['uk', 'en', 'cs'])

/** Twice the area of the triangle o-a-b; its sign says on which side of o→a the point b lies. */
const side = (/** @type {Point} */ o, /** @type {Point} */ a, /** @type {Point} */ b) =>
  (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])

/** A point already known to be on the line through a and b: is it between them? */
const between = (/** @type {Point} */ a, /** @type {Point} */ b, /** @type {Point} */ point) =>
  Math.min(a[0], b[0]) <= point[0] &&
  point[0] <= Math.max(a[0], b[0]) &&
  Math.min(a[1], b[1]) <= point[1] &&
  point[1] <= Math.max(a[1], b[1])

/** Do the lines a–b and c–d cross or touch? */
function meet(/** @type {Point} */ a, /** @type {Point} */ b, /** @type {Point} */ c, /** @type {Point} */ d) {
  const [abc, abd, cda, cdb] = [side(a, b, c), side(a, b, d), side(c, d, a), side(c, d, b)]
  if (abc * abd < 0 && cda * cdb < 0) return true
  return (
    (abc === 0 && between(a, b, c)) ||
    (abd === 0 && between(a, b, d)) ||
    (cda === 0 && between(c, d, a)) ||
    (cdb === 0 && between(c, d, b))
  )
}

/**
 * What is wrong with a figure; empty when it can be played on every screen. Points and lines are
 * numbered from 1, as the child sees them.
 * @param {Figure} figure
 * @returns {string[]}
 */
export function checkFigure(figure) {
  /** @type {string[]} */
  const problems = []
  if (typeof figure.id !== 'string' || !/^[a-z][a-z0-9-]*$/.test(figure.id)) {
    problems.push('id must be lowercase words joined by hyphens')
  }
  if (typeof figure.group !== 'string' || !/^[a-z][a-z0-9-]*$/.test(figure.group)) {
    problems.push('group must be a lowercase word, for example "sea"')
  }
  for (const lang of LANGS) {
    const name = figure.names?.[lang]
    if (typeof name !== 'string' || name.trim() === '') problems.push(`names.${lang} is missing`)
    else if (splitSentences(name).length !== 1) problems.push(`names.${lang} must be one sentence: it is one recording`)
  }
  if (typeof figure.art !== 'string' || !figure.art.includes('<svg')) problems.push('art must be SVG markup')
  if (typeof figure.closed !== 'boolean') problems.push('closed must be true or false')

  const points = Array.isArray(figure.points) ? figure.points : []
  if (points.length < MIN_POINTS) {
    problems.push(`a figure needs at least ${MIN_POINTS} points, this one has ${points.length}`)
    return problems
  }
  const onField = points.map(
    (point) => Array.isArray(point) && point.length === 2 && point.every((n) => Number.isFinite(n) && n >= 0 && n <= 100),
  )
  onField.forEach((ok, index) => {
    if (!ok) problems.push(`point ${index + 1} is not on the field: two numbers from 0 to 100`)
  })
  if (onField.includes(false)) return problems

  for (let i = 0; i < points.length; i++) {
    for (let j = i + 1; j < points.length; j++) {
      const apart = Math.hypot(points[i][0] - points[j][0], points[i][1] - points[j][1])
      if (apart < MIN_GAP) {
        problems.push(`points ${i + 1} and ${j + 1} are too close: ${apart.toFixed(1)} apart, at least ${MIN_GAP} needed`)
      }
    }
  }

  // Line i runs from point i to the next one; the last line of a closed figure runs back to the first.
  const lines = figure.closed ? points.length : points.length - 1
  const next = (/** @type {number} */ i) => (i + 1) % points.length
  const name = (/** @type {number} */ i) => `${i + 1}–${next(i) + 1}`
  for (let i = 0; i < lines; i++) {
    for (let j = i + 1; j < lines; j++) {
      // Neighbours share a point, which is not a crossing.
      if (next(i) === j || next(j) === i) continue
      if (meet(points[i], points[next(i)], points[j], points[next(j)])) {
        problems.push(`line ${name(i)} crosses line ${name(j)}`)
      }
    }
  }

  for (const box of SMALLEST.boxes) {
    const few = frames(points, [box], SMALLEST.star).filter((run) => run.length < MIN_IN_FRAME)
    for (const run of few) {
      const stars = run.length === 1 ? `star ${run[0] + 1}` : `stars ${run[0] + 1}–${run[run.length - 1] + 1}`
      problems.push(
        `on the smallest phone (a board of ${box.width} × ${box.height}) ${stars} would be shown alone: ` +
          `move the points around them further apart, so that a frame holds at least ${MIN_IN_FRAME}`,
      )
    }
  }
  return problems
}

// Dropping a file into the folder is all it takes to add a figure.
const files = /** @type {Record<string, Figure | undefined>} */ (
  import.meta.glob('./figures/*.js', { eager: true, import: 'default' })
)

/** What is wrong with the figures of the game; empty when all is well. */
export const figureProblems = /** @type {string[]} */ ([])

/** Every figure, by id. @type {Map<string, Figure>} */
export const figures = new Map()

for (const [path, figure] of Object.entries(files)) {
  const expected = path.split('/').pop()?.replace(/\.js$/, '') ?? ''
  if (!figure || typeof figure !== 'object') {
    figureProblems.push(`${path}: has no default export`)
    continue
  }
  if (figure.id !== expected) figureProblems.push(`${path}: id "${figure.id}" must match the file name "${expected}"`)
  for (const problem of checkFigure(figure)) figureProblems.push(`Figure "${expected}": ${problem}`)
  figures.set(expected, figure)
}

/**
 * The figures that fit, smallest first (and by id among equals, so the order never changes by itself).
 * @param {{ group?: string, min?: number, max?: number }} [wanted] `min` and `max` count points
 * @returns {Figure[]}
 */
export function figuresOf({ group, min = 0, max = Infinity } = {}) {
  return [...figures.values()]
    .filter((figure) => (!group || figure.group === group) && figure.points.length >= min && figure.points.length <= max)
    .sort((a, b) => a.points.length - b.points.length || a.id.localeCompare(b.id))
}
