/** @typedef {-1 | 1} Side the left one, the right one */

/** One side is never asked for more times in a row than this. */
const MAX_RUN = 3

/**
 * Which of two sides is asked next, over a whole session. No screen here.
 *
 * The picker of `choose` never asks for the same thing twice in a row, which with two sides means
 * taking turns: a child would win without listening. Here a side may repeat, up to three times, and
 * both come equally often. A side that was missed comes back in one of the next two questions, by
 * chance which, so that "the same again after a mistake" cannot be learned instead of the word. Only
 * when it has no questions left does it not come back: equal shares go first.
 *
 * @param {object} options
 * @param {import('../../engine/rng.js').Rng} options.rng
 * @param {number} options.count how many questions the session has
 */
export function createSides({ rng, count }) {
  const half = Math.floor(count / 2)
  /** Questions left for each side; the odd one goes to either. @type {Record<Side, number>} */
  const left = { [-1]: half, 1: half }
  if (count % 2) left[rng.pick(/** @type {Side[]} */ ([-1, 1]))] += 1
  /** The side asked last, and how many times in a row. */
  let last = /** @type {Side} */ (1)
  let run = 0
  /** A missed side that has to come back. @type {{ side: Side, within: number } | null} */
  let due = null

  /** Can the rest still be asked without too long a row, if this side is next? @param {Side} side */
  function fits(side) {
    if (left[side] === 0) return false
    const row = side === last ? run + 1 : 1
    if (row > MAX_RUN) return false
    const same = left[side] - 1
    const other = left[/** @type {Side} */ (-side)]
    // Every question of one side parts two rows of the other; the row in progress has some room too.
    return other <= MAX_RUN * (same + 1) && same <= MAX_RUN - row + MAX_RUN * other
  }

  return {
    /** @returns {Side} */
    next() {
      const sides = /** @type {Side[]} */ ([-1, 1])
      const possible = sides.filter(fits)
      const mustReturn = due?.within === 1 && possible.includes(due.side)
      const side = mustReturn
        ? /** @type {{ side: Side }} */ (due).side
        : possible.length > 0
          ? rng.weighted(possible, possible.map((option) => left[option]))
          : rng.pick(sides)

      run = side === last ? run + 1 : 1
      last = side
      left[side] = Math.max(0, left[side] - 1)
      if (due) due = due.side === side || due.within === 1 ? null : { side: due.side, within: due.within - 1 }
      return side
    },
    /** The child got this side wrong: ask for it again soon. @param {Side} side */
    miss(side) {
      due = { side, within: 2 }
    },
  }
}
