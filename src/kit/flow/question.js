/** @typedef {import('../types.js').ItemId} ItemId */

/**
 * @typedef {object} Verdict
 * @property {boolean} correct
 * @property {boolean} first this was the first attempt; only first attempts go into the statistics
 * @property {number} mistakes wrong answers to this question so far
 * @property {boolean} highlight time to make the right answer glow
 */

/**
 * The rules of one question, without any screen: what counts as right, which attempt it is,
 * and when the hint ladder reaches its last step.
 *
 * @param {ItemId} expected
 * @param {{ highlightAfter?: number }} [options] mistakes before the right answer glows
 */
export function createQuestion(expected, { highlightAfter = 2 } = {}) {
  let attempts = 0
  let mistakes = 0
  let solved = false

  return {
    expected,
    get mistakes() {
      return mistakes
    },
    get solved() {
      return solved
    },
    /**
     * @param {ItemId} chosen
     * @returns {Verdict | null} null once the question is solved
     */
    answer(chosen) {
      if (solved) return null
      attempts += 1
      const correct = String(chosen) === String(expected)
      if (correct) solved = true
      else mistakes += 1
      return { correct, first: attempts === 1, mistakes, highlight: !correct && mistakes >= highlightAfter }
    },
  }
}
