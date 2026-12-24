import { describe, expect, it } from 'vitest'
import { GAP, closest, frameView, frames, place, viewOf } from '../../src/kit/flow/frames.js'

/** @typedef {[number, number]} Point */

/** A row of points, `step` apart. @param {number} count @param {number} step @returns {Point[]} */
const row = (count, step) => Array.from({ length: count }, (_, i) => /** @type {Point} */ ([10 + i * step, 50]))

/**
 * Every star of a frame, and the one before it, on screen and clear of the others.
 * @param {Point[]} points @param {number[]} run @param {{ width: number, height: number }} box @param {number} star
 */
function expectRoom(points, run, box, star) {
  const view = frameView(points, run, box, star)
  const shown = (run[0] > 0 ? [run[0] - 1, ...run] : run).map((index) => points[index])
  expect(closest(shown) * view.k).toBeGreaterThanOrEqual(star * GAP - 1e-6)
  for (const point of shown) {
    const { x, y } = place(point, view)
    expect(Math.abs(x)).toBeLessThanOrEqual(box.width / 2 - star / 2 + 1e-6)
    expect(Math.abs(y)).toBeLessThanOrEqual(box.height / 2 - star / 2 + 1e-6)
  }
}

describe('closest', () => {
  it('is the smallest distance between any two points', () => {
    expect(closest([[0, 0], [30, 40], [30, 46]])).toBe(6)
  })

  it('is endless for a single point', () => {
    expect(closest([[5, 5]])).toBe(Infinity)
  })
})

describe('viewOf', () => {
  it('shows the points as large as the box allows, half a star away from its edges', () => {
    const view = viewOf([[0, 0], [100, 50]], { width: 400, height: 300 }, 50)
    expect(view).toEqual({ k: 3.5, cx: 50, cy: 25 })
  })

  it('places a point from the middle of the box', () => {
    const view = viewOf([[0, 0], [100, 50]], { width: 400, height: 300 }, 50)
    expect(place([0, 0], view)).toEqual({ x: -175, y: -87.5 })
    expect(place([100, 50], view)).toEqual({ x: 175, y: 87.5 })
  })

  it('does not zoom in without end on two stars that stand close', () => {
    const near = viewOf([[50, 50], [60, 50]], { width: 300, height: 300 }, 60)
    const one = viewOf([[50, 50]], { width: 300, height: 300 }, 60)
    expect(near.k).toBe(10)
    expect(one.k).toBe(10)
  })

  it('shows nothing bigger than nothing in a box smaller than a star', () => {
    expect(viewOf([[0, 0], [100, 100]], { width: 40, height: 40 }, 56).k).toBe(0)
  })
})

describe('frames', () => {
  const phone = { width: 286, height: 280 }
  const tablet = { width: 720, height: 560 }

  it('shows a figure whole when its stars have the room', () => {
    /** @type {Point[]} */
    const points = [[10, 10], [90, 10], [90, 90], [10, 90]]
    expect(frames(points, [phone], 56)).toEqual([[0, 1, 2, 3]])
  })

  it('cuts a tight row into runs in order, with no star left out and none twice', () => {
    const points = row(12, 9)
    const runs = frames(points, [phone], 56)
    expect(runs.length).toBeGreaterThan(1)
    expect(runs.flat()).toEqual(points.map((_, index) => index))
  })

  it('gives every star of a frame room, and keeps the star before the frame in view', () => {
    const points = row(12, 9)
    for (const run of frames(points, [phone], 56)) expectRoom(points, run, phone, 56)
  })

  it('never puts more stars in a frame than it is told to', () => {
    const points = row(9, 10).concat(row(9, 10).map(([x]) => /** @type {Point} */ ([x, 80])).reverse())
    const runs = frames(points, [tablet], 56, { max: 5 })
    expect(Math.max(...runs.map((run) => run.length))).toBeLessThanOrEqual(5)
  })

  it('shows a figure that is only a little over the limit whole, if it fits', () => {
    const points = row(10, 9)
    expect(frames(points, [{ width: 1000, height: 300 }], 56, { max: 8 })).toHaveLength(1)
  })

  it('makes frames that fit every box it is given', () => {
    const points = row(6, 12)
    const wide = { width: 700, height: 200 }
    const tall = { width: 200, height: 700 }
    expect(frames(points, [wide], 56)).toHaveLength(1)
    const both = frames(points, [wide, tall], 56)
    expect(both.length).toBeGreaterThan(1)
    for (const run of both) {
      expectRoom(points, run, wide, 56)
      expectRoom(points, run, tall, 56)
    }
  })

  it('does not leave one or two stars alone at the end when the frame before can spare some', () => {
    const points = row(10, 10)
    const runs = frames(points, [{ width: 640, height: 300 }], 56, { max: 4 })
    expect(runs.flat()).toEqual(points.map((_, index) => index))
    expect(runs[runs.length - 1].length).toBeGreaterThanOrEqual(3)
    for (const run of runs) expect(run.length).toBeLessThanOrEqual(4)
  })

  it('does not fly to one star alone when the frames around it can share theirs', () => {
    /** @type {Point[]} */
    const points = [[10, 50], [5, 28], [23, 32], [26, 12], [24, 23], [47, 31], [39, 38], [67, 27], [77, 23], [88, 50], [95, 68], [71, 67], [81, 68], [82, 87]]
    const box = { width: 380, height: 300 }
    const runs = frames(points, [box], 60)
    expect(runs.flat()).toEqual(points.map((_, index) => index))
    expect(Math.min(...runs.map((run) => run.length))).toBeGreaterThanOrEqual(2)
    // And no more flights for it: five frames is the fewest these points can be shown in.
    expect(runs).toHaveLength(5)
    for (const run of runs) expectRoom(points, run, box, 60)
  })

  it('still gets through stars that are too close to be shown apart', () => {
    /** @type {Point[]} */
    const points = [[50, 50], [51, 50], [52, 50]]
    expect(frames(points, [phone], 56).flat()).toEqual([0, 1, 2])
  })

  it('has nothing to show for no points', () => {
    expect(frames([], [phone], 56)).toEqual([])
  })

  it('cuts only the points that are left when told where to go on from, the one before them still in view', () => {
    const points = row(12, 9)
    const runs = frames(points, [phone], 56, { from: 5 })
    expect(runs.length).toBeGreaterThan(1)
    expect(runs.flat()).toEqual([5, 6, 7, 8, 9, 10, 11])
    // The next line starts at the point before: `expectRoom` wants it on screen too.
    for (const run of runs) expectRoom(points, run, phone, 56)
  })

  it('shows what is left whole when it fits, however long the figure was', () => {
    const points = row(14, 9)
    const wide = { width: 1000, height: 300 }
    expect(frames(points, [wide], 56).length).toBeGreaterThan(1)
    expect(frames(points, [wide], 56, { from: 6 })).toEqual([[6, 7, 8, 9, 10, 11, 12, 13]])
  })

  it('has nothing to cut when no point is left', () => {
    expect(frames(row(5, 20), [phone], 56, { from: 5 })).toEqual([])
  })
})
