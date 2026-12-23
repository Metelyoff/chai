import { describe, expect, it } from 'vitest'
import { createRng } from '../../src/engine/rng.js'
import { createPicker, pickDistractors } from '../../src/engine/picker.js'

const ids = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]

/** @param {ReturnType<typeof createPicker>} picker @param {number} n */
function tally(picker, n) {
  /** @type {Record<string, number>} */
  const counts = {}
  for (let i = 0; i < n; i++) {
    const id = picker.next()
    counts[id] = (counts[id] ?? 0) + 1
  }
  return counts
}

describe('picker', () => {
  it('never asks the same item twice in a row', () => {
    const picker = createPicker({ ids, rng: createRng(5) })
    let prev = picker.next()
    for (let i = 0; i < 300; i++) {
      const cur = picker.next()
      expect(cur).not.toBe(prev)
      prev = cur
    }
  })

  it('brings back items the child got wrong more often', () => {
    const stats = { 6: { seen: 10, ok: 3 }, 9: { seen: 10, ok: 4 }, 2: { seen: 10, ok: 10 } }
    const counts = tally(createPicker({ ids, rng: createRng(11), stats }), 4000)
    expect(counts[6]).toBeGreaterThan(counts[2] * 1.8)
    expect(counts[9]).toBeGreaterThan(counts[2] * 1.5)
  })

  it('still asks every item, including the ones answered well', () => {
    const stats = Object.fromEntries(ids.map((id) => [id, { seen: 20, ok: id === 6 ? 0 : 20 }]))
    const counts = tally(createPicker({ ids, rng: createRng(2), stats }), 2000)
    for (const id of ids) expect(counts[id]).toBeGreaterThan(50)
  })

  it('respects base weights (zero can be made rarer)', () => {
    const counts = tally(createPicker({ ids, rng: createRng(9), weights: { 0: 0.3 } }), 4000)
    expect(counts[0]).toBeLessThan(counts[5] * 0.6)
  })

  it('raises the weight of an item missed in this session', () => {
    const picker = createPicker({ ids, rng: createRng(4) })
    picker.miss(7)
    picker.miss(7)
    const counts = tally(picker, 4000)
    expect(counts[7]).toBeGreaterThan(counts[3] * 1.8)
  })

  it('works with a single item', () => {
    const picker = createPicker({ ids: [4], rng: createRng(1) })
    expect(picker.next()).toBe(4)
    expect(picker.next()).toBe(4)
  })
})

describe('pickDistractors', () => {
  const confusables = [
    [6, 9],
    [2, 5],
    [1, 7],
    [3, 8],
  ]

  it('returns the requested number of unique wrong answers', () => {
    const out = pickDistractors({ target: 4, pool: ids, count: 3, rng: createRng(1) })
    expect(out).toHaveLength(3)
    expect(new Set(out).size).toBe(3)
    expect(out).not.toContain(4)
  })

  it('in "near" mode puts the confusable partner and the neighbours first', () => {
    for (let seed = 0; seed < 20; seed++) {
      const out = pickDistractors({
        target: 6,
        pool: ids,
        count: 2,
        rng: createRng(seed),
        mode: 'near',
        confusables,
      })
      expect(out).toContain(9)
      expect([5, 7]).toContain(out.find((x) => x !== 9))
    }
  })

  it('never returns more than the pool allows', () => {
    const out = pickDistractors({ target: 1, pool: [1, 2], count: 3, rng: createRng(1) })
    expect(out).toEqual([2])
  })
})
