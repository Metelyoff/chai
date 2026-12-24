import { readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { checkFigure, figureProblems, figures, figuresOf } from '../../src/kit/figures.js'

/** @typedef {import('../../src/kit/types.js').Figure} Figure */

/** A plain house: six points, nothing wrong with it. @param {Partial<Figure>} [extra] @returns {Figure} */
const house = (extra = {}) => ({
  id: 'house',
  group: 'home',
  names: { uk: 'Хатка!', en: 'A house!', cs: 'Domek!' },
  points: [
    [20, 90],
    [20, 45],
    [50, 15],
    [80, 45],
    [80, 90],
    [50, 90],
  ],
  closed: true,
  art: '<svg viewBox="0 0 32 32"></svg>',
  ...extra,
})

describe('checkFigure', () => {
  it('finds nothing wrong with a good figure', () => {
    expect(checkFigure(house())).toEqual([])
  })

  it('wants an id made of lowercase words and a group', () => {
    expect(checkFigure(house({ id: 'My House' }))).toContainEqual(expect.stringMatching(/id/))
    expect(checkFigure(house({ group: '' }))).toContainEqual(expect.stringMatching(/group/))
  })

  it('wants what the voice calls out in all three languages, one sentence each', () => {
    const noCzech = /** @type {Figure} */ (house({ names: /** @type {any} */ ({ uk: 'Хатка!', en: 'A house!' }) }))
    expect(checkFigure(noCzech)).toContainEqual(expect.stringMatching(/names\.cs/))
    const twoSentences = house({ names: { uk: 'Це хатка. Ура!', en: 'A house!', cs: 'Domek!' } })
    expect(checkFigure(twoSentences)).toContainEqual(expect.stringMatching(/names\.uk.*one sentence/))
  })

  it('wants at least four points, all on the field', () => {
    expect(checkFigure(house({ points: [[10, 10], [90, 10], [50, 90]] }))).toContainEqual(
      expect.stringMatching(/at least 4/),
    )
    const outside = house({ points: [[20, 90], [20, 45], [50, -5], [80, 45], [80, 90], [50, 90]] })
    expect(checkFigure(outside)).toContainEqual(expect.stringMatching(/point 3.*field/))
  })

  it('names the two points that stand too close to be two stars', () => {
    const close = house({ points: [[20, 90], [20, 45], [50, 15], [80, 45], [80, 90], [74, 90]] })
    expect(checkFigure(close)).toContainEqual(expect.stringMatching(/points 5 and 6.*close/))
  })

  it('names the two lines that cross', () => {
    const crossed = house({ points: [[20, 90], [80, 45], [50, 15], [20, 45], [80, 90], [50, 90]] })
    expect(checkFigure(crossed)).toContainEqual(expect.stringMatching(/line 1–2 crosses line 4–5/))
  })

  it('counts the line that closes the figure among the lines', () => {
    /** @type {Figure['points']} */
    const points = [[10, 60], [40, 10], [70, 60], [40, 90], [95, 80]]
    expect(checkFigure(house({ points, closed: false }))).toEqual([])
    expect(checkFigure(house({ points, closed: true }))).toContainEqual(expect.stringMatching(/line 5–1/))
  })

  it('wants a picture', () => {
    expect(checkFigure(house({ art: '' }))).toContainEqual(expect.stringMatching(/art/))
  })

  it('refuses a figure that the smallest phone could only show two stars at a time', () => {
    const jumpy = house({ points: [[5, 5], [95, 95], [5, 20], [95, 80], [5, 35], [95, 65]], closed: false })
    expect(checkFigure(jumpy)).toContainEqual(expect.stringMatching(/smallest/))
  })
})

describe('the figures of the game', () => {
  it('have nothing wrong with them', () => {
    expect(figureProblems).toEqual([])
  })

  it('are all found, each under the name of its file', () => {
    const files = readdirSync(new URL('../../src/kit/figures', import.meta.url)).filter((name) => name.endsWith('.js'))
    expect([...figures.keys()].sort()).toEqual(files.map((name) => name.replace(/\.js$/, '')).sort())
  })

  it('can be picked by size and by group', () => {
    const small = figuresOf({ max: 10 })
    expect(small.length).toBeGreaterThan(0)
    for (const figure of small) expect(figure.points.length).toBeLessThanOrEqual(10)
    for (const figure of figuresOf({ min: 11 })) expect(figure.points.length).toBeGreaterThanOrEqual(11)
    for (const figure of figuresOf({ group: 'sea' })) expect(figure.group).toBe('sea')
    expect(figuresOf()).toHaveLength(figures.size)
  })

  it('come smallest first, so a level that takes the first ones takes the easy ones', () => {
    const sizes = figuresOf().map((figure) => figure.points.length)
    expect(sizes).toEqual([...sizes].sort((a, b) => a - b))
  })
})
