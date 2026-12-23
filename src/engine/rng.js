/**
 * Small seeded random generator (mulberry32). A fixed seed makes lessons repeatable in tests.
 * @param {number} [seed]
 */
export function createRng(seed) {
  let state = seed === undefined ? Math.floor(Math.random() * 2 ** 32) >>> 0 : seed >>> 0

  function next() {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }

  /** @param {number} bound */
  const int = (bound) => Math.floor(next() * bound)

  /**
   * @template T
   * @param {readonly T[]} items
   * @returns {T}
   */
  const pick = (items) => items[int(items.length)]

  /**
   * @template T
   * @param {readonly T[]} items
   * @returns {T[]} a shuffled copy
   */
  function shuffle(items) {
    const out = [...items]
    for (let i = out.length - 1; i > 0; i--) {
      const j = int(i + 1)
      ;[out[i], out[j]] = [out[j], out[i]]
    }
    return out
  }

  /**
   * @template T
   * @param {readonly T[]} items
   * @param {readonly number[]} weights same length as items; zero means never
   * @returns {T}
   */
  function weighted(items, weights) {
    const total = weights.reduce((sum, w) => sum + Math.max(0, w), 0)
    if (total <= 0) return pick(items)
    let roll = next() * total
    for (let i = 0; i < items.length; i++) {
      roll -= Math.max(0, weights[i])
      if (roll < 0) return items[i]
    }
    return items[items.length - 1]
  }

  return { next, int, pick, shuffle, weighted }
}

/** @typedef {ReturnType<typeof createRng>} Rng */
