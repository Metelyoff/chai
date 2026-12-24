import { describe, expect, it } from 'vitest'
import { createRng } from '../../src/engine/rng.js'
import { createSides } from '../../src/kit/flow/sides.js'

const SEEDS = Array.from({ length: 300 }, (_, seed) => seed)

/**
 * A whole session. `wrongAt` are the places (from 0) where the child makes a mistake.
 * @param {number} seed @param {number} count @param {number[]} [wrongAt]
 */
function session(seed, count, wrongAt = []) {
  const sides = createSides({ rng: createRng(seed), count })
  return Array.from({ length: count }, (_, index) => {
    const side = sides.next()
    if (wrongAt.includes(index)) sides.miss(side)
    return side
  })
}

/** @param {number[]} row */
function longestRun(row) {
  let longest = 0
  let run = 0
  row.forEach((side, index) => {
    run = side === row[index - 1] ? run + 1 : 1
    longest = Math.max(longest, run)
  })
  return longest
}

/** @param {number[]} row */
const lefts = (row) => row.filter((side) => side === -1).length

describe('the order of the two sides', () => {
  it('asks for both sides equally often, whatever the child gets wrong', () => {
    for (const seed of SEEDS) {
      expect(lefts(session(seed, 12)), `seed ${seed}`).toBe(6)
      expect(lefts(session(seed, 12, [0, 3, 4, 9])), `seed ${seed} with mistakes`).toBe(6)
    }
  })

  it('gives the odd question to either side by chance', () => {
    const counts = new Set(SEEDS.map((seed) => lefts(session(seed, 5))))
    expect([...counts].sort()).toEqual([2, 3])
  })

  it('never asks for one side more than three times in a row', () => {
    for (const seed of SEEDS) {
      expect(longestRun(session(seed, 12)), `seed ${seed}`).toBeLessThanOrEqual(3)
      expect(longestRun(session(seed, 12, [1, 2, 6, 10])), `seed ${seed} with mistakes`).toBeLessThanOrEqual(3)
    }
  })

  it('does repeat a side, so taking turns without listening does not win', () => {
    const repeating = SEEDS.filter((seed) => longestRun(session(seed, 12)) >= 2)
    expect(repeating.length).toBeGreaterThan(SEEDS.length * 0.95)
  })

  it('starts with either side', () => {
    const first = SEEDS.filter((seed) => session(seed, 12)[0] === -1).length
    expect(first).toBeGreaterThan(SEEDS.length * 0.35)
    expect(first).toBeLessThan(SEEDS.length * 0.65)
  })

  it('brings a missed side back in the next two questions', () => {
    for (const seed of SEEDS) {
      const row = session(seed, 12, [2])
      expect(row.slice(3, 5), `seed ${seed}`).toContain(row[2])
    }
  })

  it('does not always bring it back at once: that could be learned instead of listening', () => {
    const atOnce = SEEDS.filter((seed) => {
      const row = session(seed, 12, [2])
      return row[3] === row[2]
    }).length
    expect(atOnce).toBeGreaterThan(SEEDS.length * 0.2)
    expect(atOnce).toBeLessThan(SEEDS.length * 0.8)
  })
})
