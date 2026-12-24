/**
 * Frames: showing more things than a screen holds at a size a finger can hit.
 *
 * A mechanic has points on a field (a figure of twenty stars) and a box on screen (its board). Stars
 * keep their size in pixels, so twenty of them would lie on top of each other. The points are cut
 * into runs, each shown on its own: the "camera" looks at one run, then flies to the next.
 * Pure geometry: nothing here knows about stars, the DOM or a mechanic.
 */

/** @typedef {[number, number]} Point on the field, x to the right and y down */
/** @typedef {{ width: number, height: number }} Box in px */
/**
 * How a part of the field is shown in a box.
 * @typedef {object} View
 * @property {number} k px for one unit of the field
 * @property {number} cx the point of the field in the middle of the box
 * @property {number} cy
 */

/** Two stars are apart when their middles are this many star sizes from each other. */
export const GAP = 1.12
/** The camera never comes closer than this many field units across the short side of the box. */
const NEAREST = 24

/**
 * The smallest distance between any two of the points, in field units.
 * @param {Point[]} points
 */
export function closest(points) {
  let least = Infinity
  for (let i = 0; i < points.length; i++) {
    for (let j = i + 1; j < points.length; j++) {
      least = Math.min(least, Math.hypot(points[i][0] - points[j][0], points[i][1] - points[j][1]))
    }
  }
  return least
}

/**
 * The view that shows these points as large as the box allows: their middle in the middle of the
 * box, every point at least half a star away from its edges.
 * @param {Point[]} points at least one
 * @param {Box} box
 * @param {number} star the size of what stands on a point, in px
 * @returns {View}
 */
export function viewOf(points, box, star) {
  const xs = points.map((point) => point[0])
  const ys = points.map((point) => point[1])
  const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  const roomX = Math.max(0, box.width - star)
  const roomY = Math.max(0, box.height - star)
  const k = Math.min(
    right > left ? roomX / (right - left) : Infinity,
    bottom > top ? roomY / (bottom - top) : Infinity,
    Math.min(roomX, roomY) / NEAREST,
  )
  return { k, cx: (left + right) / 2, cy: (top + bottom) / 2 }
}

/**
 * Where a point of the field is on screen, in px from the middle of the box.
 * @param {Point} point
 * @param {View} view
 */
export function place(point, view) {
  return { x: (point[0] - view.cx) * view.k, y: (point[1] - view.cy) * view.k }
}

/**
 * What a frame shows: its own points and the one before them, which the next line starts from.
 * @param {Point[]} points
 * @param {number[]} run
 */
function shown(points, run) {
  return (run[0] > 0 ? [run[0] - 1, ...run] : run).map((index) => points[index])
}

/**
 * The view of one frame.
 * @param {Point[]} points all of them
 * @param {number[]} run the frame: indexes into `points`
 * @param {Box} box
 * @param {number} star
 */
export function frameView(points, run, box, star) {
  return viewOf(shown(points, run), box, star)
}

/**
 * Cut the points into frames.
 *
 * Every frame is a run of points in their order. In each of the boxes its points, and the one before
 * them, stand apart from each other and inside the box. Give both shapes of a screen that may be
 * turned, or one box and ask again when it changes. The cut has the fewest frames there can be, and
 * of such cuts the one whose smallest frame is the largest.
 *
 * @param {Point[]} points in the order they are tapped
 * @param {Box[]} boxes every box a frame has to fit
 * @param {number} star the size of a star, in px
 * @param {{ max?: number, from?: number }} [options] `max` stars in a frame (default 8). A figure with one or
 *   two more is still shown whole when it fits: a second frame for two stars is not worth the flight.
 *   `from`: the points before this index are done, cut only the rest (default 0, all of them). Ask this
 *   way when the box changed in the middle of a figure; the point before `from` stays in view
 * @returns {number[][]} indexes into `points`, every one from `from` on exactly once
 */
export function frames(points, boxes, star, { max = 8, from = 0 } = {}) {
  /** @param {number[]} run */
  const fits = (run) => {
    const visible = shown(points, run)
    return boxes.every((box) => closest(visible) * viewOf(visible, box, star).k >= star * GAP)
  }
  /** @param {number} from @param {number} length */
  const span = (from, length) => Array.from({ length }, (_, i) => from + i)

  const left = points.length - from
  if (left <= 0) return []
  if (left <= max + 2 && fits(span(from, left))) return [span(from, left)]

  // The fewest frames there can be, and of those cuts the one whose smallest frame is the largest:
  // a flight of the camera for one star alone is a poor trade when its neighbours could have come
  // along. Worked out from the end: `best[i]` is how to cut the points from `i` on.
  const end = points.length
  /** @type {({ count: number, least: number, length: number } | undefined)[]} */
  const best = new Array(end + 1)
  best[end] = { count: 0, least: Infinity, length: 0 }
  for (let start = end - 1; start >= from; start--) {
    for (let length = 1; length <= max && start + length <= end; length++) {
      // One star is always shown, however close it stands to the one before it; a longer run that
      // does not fit ends the search, because nothing longer fits either.
      if (length > 1 && !fits(span(start, length))) break
      const rest = /** @type {NonNullable<typeof best[number]>} */ (best[start + length])
      const count = rest.count + 1
      const least = Math.min(length, rest.least)
      const now = best[start]
      // Equal cuts: the longer frame first, so the camera stays where it is as long as it can.
      if (!now || count < now.count || (count === now.count && least >= now.least)) best[start] = { count, least, length }
    }
  }
  /** @type {number[][]} */
  const runs = []
  for (let start = from; start < end; ) {
    const { length } = /** @type {NonNullable<typeof best[number]>} */ (best[start])
    runs.push(span(start, length))
    start += length
  }
  return runs
}
