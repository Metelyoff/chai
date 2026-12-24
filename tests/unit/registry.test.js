import { describe, expect, it } from 'vitest'
import { levelProblems } from '../../src/engine/registry.js'

/** @typedef {import('../../src/kit/types.js').Mechanic} Mechanic */
/** @typedef {import('../../src/kit/types.js').Content} Content */

/** @type {Content} */
const content = { id: 'things', items: [], confusables: [], ordered: true, countable: false }

/** A mechanic that wants at least `defaults.least` of something in every level. @returns {Mechanic} */
const picky = () => ({
  id: 'picky',
  defaults: { least: 2, have: 5 },
  supports: () => true,
  run: async () => {},
  check: (level) => (level.have < level.least ? [`has ${level.have}, needs ${level.least}`] : []),
})

describe('what a mechanic finds wrong with the levels of a lesson', () => {
  it('is nothing when every level can be played', () => {
    expect(levelProblems([{}, { have: 3 }], picky(), content)).toEqual([])
  })

  it('names the level, counted from one as the parent corner shows it', () => {
    expect(levelProblems([{}, { have: 1 }, { least: 9 }], picky(), content)).toEqual([
      'level 2: has 1, needs 2',
      'level 3: has 5, needs 9',
    ])
  })

  it('gives the mechanic the level as it will be played, with the defaults under it', () => {
    /** @type {Record<string, any>[]} */
    const seen = []
    const mechanic = { ...picky(), check: (/** @type {Record<string, any>} */ level) => (seen.push(level), []) }
    levelProblems([{ have: 7 }], mechanic, content)
    expect(seen).toEqual([{ least: 2, have: 7 }])
  })

  it('is nothing for a mechanic that checks nothing', () => {
    const { check: _check, ...plain } = picky()
    expect(levelProblems([{ have: 0 }], plain, content)).toEqual([])
  })
})
