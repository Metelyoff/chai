import { describe, expect, it } from 'vitest'
import numbers from '../../src/kit/content/numbers.js'
import { figures } from '../../src/kit/figures.js'
import { frameView, frames, place, viewOf } from '../../src/kit/flow/frames.js'
import connect, {
  blend,
  chooseFigures,
  glimpseAt,
  leanToward,
  noteFor,
  rayBetween,
  roomFrom,
  shot,
  starRow,
  wantedFigures,
} from '../../src/kit/mechanics/connect.js'

/** @typedef {import('../../src/kit/types.js').Figure} Figure */
/** @typedef {import('../../src/kit/types.js').ContentItem} ContentItem */
/** @typedef {[number, number]} Point */

/** A figure of `count` points; only its id and its size matter here. @param {string} id @param {number} count @returns {Figure} */
const figure = (id, count) => ({
  id,
  group: 'test',
  names: { uk: 'Так!', en: 'Yes!', cs: 'Ano!' },
  closed: true,
  art: '<svg viewBox="0 0 32 32"></svg>',
  points: Array.from({ length: count }, (_, i) => /** @type {Point} */ ([i * 5, i * 5])),
})

/** Chance that changes nothing, and chance that turns everything around. */
const asIs = (/** @type {readonly Figure[]} */ list) => [...list]
const turned = (/** @type {readonly Figure[]} */ list) => [...list].reverse()

/** @param {Figure[]} list */
const ids = (list) => list.map((entry) => entry.id)

/** The numbers 1–20, as a long content set would have them. @type {ContentItem[]} */
const twenty = Array.from({ length: 20 }, (_, i) => ({
  id: i + 1,
  glyph: String(i + 1),
  names: { uk: `${i + 1}`, en: `${i + 1}`, cs: `${i + 1}` },
}))

/** A row of points, `step` apart. @param {number} count @param {number} step @returns {Point[]} */
const row = (count, step) => Array.from({ length: count }, (_, i) => /** @type {Point} */ ([10 + i * step, 50]))

describe('which figures a session gets', () => {
  it('leaves out a figure with more points than there are items to put on them', () => {
    const chosen = chooseFigures([figure('a', 6), figure('b', 12), figure('c', 10)], {
      room: 10,
      pick: 5,
      found: {},
      shuffle: asIs,
    })
    expect(ids(chosen)).toEqual(['a', 'c'])
  })

  it('takes as many as the level asks for', () => {
    const all = [figure('a', 6), figure('b', 7), figure('c', 8)]
    expect(chooseFigures(all, { room: 10, pick: 2, found: {}, shuffle: asIs })).toHaveLength(2)
  })

  it('puts the figures that were not found yet first, then the ones found least often', () => {
    const all = [figure('a', 6), figure('b', 7), figure('c', 8), figure('d', 9)]
    const chosen = chooseFigures(all, { room: 10, pick: 3, found: { a: 3, b: 1 }, shuffle: asIs })
    expect(ids(chosen)).toEqual(['c', 'd', 'b'])
  })

  it('leaves the order among equals to chance', () => {
    const all = [figure('a', 6), figure('b', 7), figure('c', 8)]
    expect(ids(chooseFigures(all, { room: 10, pick: 3, found: {}, shuffle: turned }))).toEqual(['c', 'b', 'a'])
    expect(ids(chooseFigures(all, { room: 10, pick: 3, found: { c: 1 }, shuffle: turned }))).toEqual(['b', 'a', 'c'])
  })

  it('has nothing to offer when no figure fits', () => {
    expect(chooseFigures([figure('b', 12)], { room: 10, pick: 2, found: {}, shuffle: asIs })).toEqual([])
  })
})

describe('which figures a level means', () => {
  it('finds figures by their ids and skips an id nobody has', () => {
    expect(ids(wantedFigures(['fish', 'no-such-figure']))).toEqual(['fish'])
  })

  it('finds figures by size and kind', () => {
    const small = wantedFigures({ max: 10 })
    expect(small.length).toBeGreaterThan(0)
    for (const entry of small) expect(entry.points.length).toBeLessThanOrEqual(10)
    for (const entry of wantedFigures({ group: 'sea' })) expect(entry.group).toBe('sea')
  })

  it('means every figure when the level says nothing', () => {
    expect(wantedFigures(undefined)).toHaveLength(figures.size)
  })
})

describe('which item stands on which star', () => {
  it('starts at the item the level names and gives every star the next one', () => {
    const stars = starRow(numbers.items, { from: 1 }, 9)
    expect(stars.map((star) => star.item.id)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9])
  })

  it('can start at any item', () => {
    expect(starRow(numbers.items, { from: 0 }, 3).map((star) => star.item.id)).toEqual([0, 1, 2])
    expect(starRow(twenty, { from: 11 }, 4).map((star) => star.item.id)).toEqual([11, 12, 13, 14])
  })

  it('takes an id written as text for the same item: a level may come from an address', () => {
    expect(starRow(numbers.items, { from: '1' }, 2).map((star) => star.item.id)).toEqual([1, 2])
  })

  it('starts at the first item when the content has no such item', () => {
    expect(starRow(numbers.items, { from: 'a' }, 2).map((star) => star.item.id)).toEqual([0, 1])
  })

  it('knows how many stars the content can fill', () => {
    expect(roomFrom(numbers.items, 1)).toBe(10)
    expect(roomFrom(numbers.items, 0)).toBe(11)
    expect(roomFrom(twenty, 1)).toBe(20)
  })

  it('names no item before its tap unless the level says from which one', () => {
    expect(starRow(twenty, { from: 1 }, 12).some((star) => star.named)).toBe(false)
    expect(starRow(twenty, { from: 1, nameFrom: null }, 12).some((star) => star.named)).toBe(false)
  })

  it('names every item from `nameFrom` on', () => {
    const named = starRow(twenty, { from: 1, nameFrom: 11 }, 13).filter((star) => star.named)
    expect(named.map((star) => star.item.id)).toEqual([11, 12, 13])
  })

  it('names all of them when the row starts past `nameFrom`', () => {
    expect(starRow(twenty, { from: 12, nameFrom: 11 }, 3).every((star) => star.named)).toBe(true)
  })

  it('names nobody when the content has no item `nameFrom`', () => {
    expect(starRow(numbers.items, { from: 1, nameFrom: 11 }, 10).some((star) => star.named)).toBe(false)
  })
})

describe('the note of a star', () => {
  it('climbs the scale one note for every star', () => {
    expect([0, 1, 2, 10].map(noteFor)).toEqual([1, 2, 3, 11])
  })

  it('goes on climbing however long the figure is: the scale of the sounds has no end', () => {
    expect([11, 19, 59].map(noteFor)).toEqual([12, 20, 60])
  })
})

describe('how much of the picture shows while it is joined', () => {
  it('is nothing for the first third of the stars: the beginning is a riddle', () => {
    expect([0, 1, 4].map((lit) => glimpseAt(lit, 12, 0.2))).toEqual([0, 0, 0])
  })

  it('grows with every star after that, slowly at first, up to what the level allows', () => {
    const steps = Array.from({ length: 13 }, (_, lit) => glimpseAt(lit, 12, 0.2))
    for (let lit = 5; lit <= 12; lit++) expect(steps[lit]).toBeGreaterThan(steps[lit - 1])
    expect(steps[8]).toBeLessThan(0.1)
    expect(steps[12]).toBeCloseTo(0.2)
  })

  it('is nothing at all when the level wants no glimpse, or for a figure with no stars', () => {
    expect(glimpseAt(12, 12, 0)).toBe(0)
    expect(glimpseAt(0, 0, 0.2)).toBe(0)
  })
})

describe('a ray between two stars', () => {
  it('starts at the first star, is as long as the way to the second and points at it', () => {
    const ray = rayBetween({ x: 10, y: 20 }, { x: 40, y: 60 })
    expect(ray.x).toBe(10)
    expect(ray.y).toBe(20)
    expect(ray.length).toBe(50)
    expect(ray.angle).toBeCloseTo(53.13, 2)
  })

  it('turns the way the screen does: down is a quarter turn clockwise, up the other way', () => {
    expect(rayBetween({ x: 0, y: 0 }, { x: 0, y: 30 }).angle).toBe(90)
    expect(rayBetween({ x: 0, y: 0 }, { x: 0, y: -30 }).angle).toBe(-90)
    expect(rayBetween({ x: 0, y: 0 }, { x: -30, y: 0 }).angle).toBe(180)
  })
})

describe('what the camera shows', () => {
  const phone = { width: 286, height: 280 }
  const low = { width: 392, height: 228 }

  it('shows the first frame of a figure nobody has touched yet', () => {
    const points = row(12, 9)
    const first = frames(points, [phone], 56)[0]
    const { view, until } = shot(points, 0, phone, 56)
    expect(until).toBe(first.length)
    expect(view).toEqual(frameView(points, first, phone, 56))
  })

  it('shows a figure whole when its stars have the room', () => {
    /** @type {Point[]} */
    const points = [[10, 10], [90, 10], [90, 90], [10, 90]]
    expect(shot(points, 0, phone, 56).until).toBe(4)
  })

  it('goes on from the star that is due, and keeps the one before it in view', () => {
    const points = row(12, 9)
    const { view, until } = shot(points, 5, phone, 56)
    expect(until).toBeGreaterThan(5)
    for (const index of [4, 5, until - 1]) {
      const { x, y } = place(points[index], view)
      expect(Math.abs(x)).toBeLessThanOrEqual(phone.width / 2 - 28 + 1e-6)
      expect(Math.abs(y)).toBeLessThanOrEqual(phone.height / 2 - 28 + 1e-6)
    }
  })

  it('keeps the star that is due on screen whatever box the screen turns into', () => {
    const fish = /** @type {Figure} */ (figures.get('fish')).points
    for (const box of [phone, low, { width: 700, height: 500 }]) {
      for (let lit = 0; lit < fish.length; lit++) {
        const { view, until } = shot(fish, lit, box, 56)
        expect(until, `lit ${lit}`).toBeGreaterThan(lit)
        const { x, y } = place(fish[lit], view)
        expect(Math.abs(x), `lit ${lit} x`).toBeLessThanOrEqual(box.width / 2 - 28 + 1e-6)
        expect(Math.abs(y), `lit ${lit} y`).toBeLessThanOrEqual(box.height / 2 - 28 + 1e-6)
      }
    }
  })

  it('passes the size of a frame on', () => {
    expect(shot(row(12, 20), 0, { width: 1000, height: 300 }, 56, { max: 3 }).until).toBe(3)
  })

  it('shows the whole field when every star is lit', () => {
    const points = row(12, 9)
    const { view, until } = shot(points, 12, phone, 56)
    expect(until).toBe(12)
    expect(view).toEqual(viewOf([[0, 0], [100, 100]], phone, 56))
    // A star may stand in a corner of the field: the corners are inside the box by half a star.
    const [near, far] = [place([0, 0], view), place([100, 100], view)]
    expect(near.x).toBeCloseTo(-112)
    expect(near.y).toBeCloseTo(-112)
    expect(far.x).toBeCloseTo(112)
    expect(far.y).toBeCloseTo(112)
  })
})

describe('the camera on its way', () => {
  const from = { k: 2, cx: 10, cy: 20 }
  const to = { k: 4, cx: 50, cy: 60 }

  it('starts where it was and ends where it is going', () => {
    expect(blend(from, to, 0)).toEqual(from)
    expect(blend(from, to, 1)).toEqual(to)
  })

  it('is half-way there at half time', () => {
    expect(blend(from, to, 0.5)).toEqual({ k: 3, cx: 30, cy: 40 })
  })
})

describe('the lean toward a star', () => {
  const box = { width: 400, height: 200 }

  it('is nothing for a star in the middle of the board', () => {
    expect(leanToward({ x: 0, y: 0 }, box)).toEqual({ x: 0, y: 0 })
  })

  it('grows toward the edges, and stays small', () => {
    expect(leanToward({ x: 200, y: -100 }, box)).toEqual({ x: 0.3, y: -0.3 })
    expect(leanToward({ x: -100, y: 50 }, box)).toEqual({ x: -0.15, y: 0.15 })
  })

  it('is no bigger for a star that the camera left outside the board', () => {
    expect(leanToward({ x: 900, y: -900 }, box)).toEqual({ x: 0.3, y: -0.3 })
  })

  it('is nothing on a board with no size', () => {
    expect(leanToward({ x: 10, y: 10 }, { width: 0, height: 0 })).toEqual({ x: 0, y: 0 })
  })
})

describe('the mechanic', () => {
  it('can be played with the plain numbers as it is: they start at one, and some figure fits them', () => {
    const { defaults } = connect
    const stars = roomFrom(numbers.items, defaults.from)
    expect(stars).toBe(10)
    const chosen = chooseFigures(wantedFigures(defaults.figures), {
      room: stars,
      pick: defaults.pick,
      found: {},
      shuffle: asIs,
    })
    expect(chosen.length).toBeGreaterThan(0)
    for (const entry of chosen) expect(entry.points.length).toBeLessThanOrEqual(10)
    expect(connect.supports(numbers)).toBe(true)
  })

  it('says which sentences with a changing word it speaks, so a long set records only those', () => {
    expect(connect.speaks).toEqual(['nextIs', 'wrongHint'])
    expect(connect.long).toBe(true)
  })

  it('finds nothing wrong with a level that has a figure to join', () => {
    expect(connect.check?.({ ...connect.defaults }, numbers)).toEqual([])
    expect(connect.check?.({ ...connect.defaults, figures: ['fish'], pick: 1 }, numbers)).toEqual([])
  })

  it('says so when no figure of a level fits the content: that session would be over before it began', () => {
    // Nine numbers are left from 2 on... and only two from 9 on, which no figure can be made of.
    const tooFew = connect.check?.({ ...connect.defaults, from: 9 }, numbers) ?? []
    expect(tooFew).toHaveLength(1)
    expect(tooFew[0]).toMatch(/no figure/)
    const tooBig = connect.check?.({ ...connect.defaults, figures: { min: 16 } }, numbers) ?? []
    expect(tooBig).toHaveLength(1)
    const unknown = connect.check?.({ ...connect.defaults, figures: ['nobody'] }, numbers) ?? []
    expect(unknown).toHaveLength(1)
  })

  it('says so when a level asks for more figures than it can give', () => {
    const problems = connect.check?.({ ...connect.defaults, figures: ['fish'], pick: 2 }, numbers) ?? []
    expect(problems).toHaveLength(1)
    expect(problems[0]).toMatch(/2/)
  })
})
