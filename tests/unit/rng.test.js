import { describe, expect, it } from 'vitest'
import { createRng } from '../../src/engine/rng.js'

describe('rng', () => {
  it('gives the same sequence for the same seed', () => {
    const a = createRng(42)
    const b = createRng(42)
    expect([a.next(), a.next(), a.next()]).toEqual([b.next(), b.next(), b.next()])
  })

  it('keeps numbers in [0, 1) and ints below the bound', () => {
    const rng = createRng(7)
    for (let i = 0; i < 500; i++) {
      const x = rng.next()
      expect(x).toBeGreaterThanOrEqual(0)
      expect(x).toBeLessThan(1)
      expect(rng.int(10)).toBeLessThan(10)
    }
  })

  it('shuffles without losing or changing items, and leaves the input alone', () => {
    const rng = createRng(1)
    const input = [1, 2, 3, 4, 5, 6, 7, 8, 9]
    const out = rng.shuffle(input)
    expect(input).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9])
    expect([...out].sort((x, y) => x - y)).toEqual(input)
    expect(out).not.toEqual(input)
  })

  it('picks by weight: a zero weight is never chosen, heavier comes up more', () => {
    const rng = createRng(3)
    const counts = { a: 0, b: 0, c: 0 }
    for (let i = 0; i < 3000; i++) {
      const k = /** @type {'a'|'b'|'c'} */ (rng.weighted(['a', 'b', 'c'], [1, 3, 0]))
      counts[k]++
    }
    expect(counts.c).toBe(0)
    expect(counts.b).toBeGreaterThan(counts.a * 2)
  })
})
