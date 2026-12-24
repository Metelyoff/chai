import { describe, expect, it } from 'vitest'
import { figureMark, gridFor } from '../../src/kit/ui/album.js'

/** @typedef {import('../../src/kit/types.js').Figure} Figure */

/** @type {Figure} */
const kite = {
  id: 'kite',
  group: 'test',
  names: { uk: 'Змій!', en: 'A kite!', cs: 'Drak!' },
  closed: true,
  art: '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><path fill="#f00" d="M0 0h32v32z"/></svg>',
  points: [
    [50, 5],
    [90, 40],
    [50, 95],
    [10, 40],
  ],
}

describe('the grid of an album', () => {
  it('gives every picture the biggest square the box allows', () => {
    expect(gridFor(16, { width: 380, height: 679 })).toMatchObject({ cols: 3, rows: 6 })
    expect(gridFor(16, { width: 288, height: 346 })).toMatchObject({ cols: 4, rows: 4 })
    expect(gridFor(16, { width: 392, height: 229 })).toMatchObject({ cols: 6, rows: 3 })
  })

  it('says how big that square is', () => {
    expect(gridFor(16, { width: 288, height: 346 }).side).toBe(72)
    expect(gridFor(1, { width: 300, height: 200 }).side).toBe(200)
  })

  it('has room for every picture, whatever the count', () => {
    for (let count = 1; count <= 60; count++) {
      const { cols, rows, side } = gridFor(count, { width: 380, height: 500 })
      expect(cols * rows).toBeGreaterThanOrEqual(count)
      expect(cols * side).toBeLessThanOrEqual(380)
      expect(rows * side).toBeLessThanOrEqual(500)
    }
  })

  it('is one empty cell for nothing to show or for a box with no size', () => {
    expect(gridFor(0, { width: 300, height: 200 })).toEqual({ cols: 1, rows: 1, side: 0 })
    expect(gridFor(5, { width: 0, height: 0 })).toMatchObject({ side: 0 })
  })
})

describe('the mark of a figure in an album', () => {
  it('is the picture with its rays and stars once the figure was found', () => {
    const mark = figureMark(kite, true)
    expect(mark).toContain('#f00')
    expect(mark).toContain('M50 5 L90 40 L50 95 L10 40 Z')
    expect(mark.match(/<circle/g)).toHaveLength(4)
  })

  it('fits the picture to the field, whatever size its own markup asks for', () => {
    const mark = figureMark(kite, true)
    expect(mark).toContain('x="0" y="0" width="100" height="100"')
    expect(mark).not.toContain('width="32"')
  })

  it('is only the stars, waiting to be joined, for a figure not found yet', () => {
    const mark = figureMark(kite, false)
    expect(mark).not.toContain('#f00')
    expect(mark).not.toContain('<path')
    expect(mark.match(/<circle/g)).toHaveLength(4)
  })

  it('leaves the last ray open for a figure that is not closed', () => {
    expect(figureMark({ ...kite, closed: false }, true)).toContain('M50 5 L90 40 L50 95 L10 40"')
  })
})
