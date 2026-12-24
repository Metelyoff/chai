import { describe, expect, it } from 'vitest'
import { canTeach } from '../../src/kit/pairing.js'

/** @param {Partial<import('../../src/kit/types.js').Content>} [extra] */
const content = (extra = {}) =>
  /** @type {import('../../src/kit/types.js').Content} */ ({
    id: 'things',
    items: [],
    confusables: [],
    ordered: true,
    countable: false,
    ...extra,
  })

/** @param {Partial<import('../../src/kit/types.js').Mechanic>} [extra] */
const mechanic = (extra = {}) =>
  /** @type {import('../../src/kit/types.js').Mechanic} */ ({
    id: 'tap',
    defaults: {},
    supports: (set) => set.ordered,
    run: async () => {},
    ...extra,
  })

describe('which mechanic can teach which content', () => {
  it('asks the mechanic first', () => {
    expect(canTeach(mechanic(), content())).toBe(true)
    expect(canTeach(mechanic(), content({ ordered: false }))).toBe(false)
  })

  it('gives a long content set only to a mechanic made for long ones', () => {
    expect(canTeach(mechanic(), content({ long: true }))).toBe(false)
    expect(canTeach(mechanic({ long: true }), content({ long: true }))).toBe(true)
  })

  it('lets a mechanic made for long sets teach a short one too', () => {
    expect(canTeach(mechanic({ long: true }), content())).toBe(true)
  })

  it('never overrules a mechanic that says no', () => {
    expect(canTeach(mechanic({ long: true }), content({ long: true, ordered: false }))).toBe(false)
  })
})
