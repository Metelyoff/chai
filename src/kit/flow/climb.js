/**
 * The rules of a row that is climbed one step at a time, where a mistake can cost a step.
 * No screen here: only where the child stands and what the next mistake would cost.
 *
 * A mistake takes one step back, and never more than that for the same step: the step that was
 * lost is made again with help, and the step that was missed gets help instead of a second fall.
 * So the worst a mistake can do is one extra tap, and nobody slides back to the start.
 *
 * @param {number} length how many steps the row has
 */
export function createClimb(length) {
  let index = 0
  /** Making the lost step again. */
  let recovering = false
  /** Steps that already cost one. @type {Set<number>} */
  const slipped = new Set()

  /** Would a mistake at the step that is due cost a step? */
  const atRisk = () => index > 0 && !recovering && !slipped.has(index)

  return {
    /** Steps made so far; also the place of the step that is due. */
    get index() {
      return index
    },
    get done() {
      return index >= length
    },
    get canSlip() {
      return atRisk()
    },
    /** The step that is due was lost or missed before: help at once, and keep it out of the statistics. */
    get helped() {
      return recovering || slipped.has(index)
    },
    /** The step that was due is made. */
    right() {
      if (index >= length) return
      index += 1
      recovering = false
    },
    /**
     * A mistake at the step that is due.
     * @returns {boolean} whether it cost a step
     */
    slip() {
      if (!atRisk()) return false
      slipped.add(index)
      index -= 1
      recovering = true
      return true
    },
  }
}

/** @typedef {ReturnType<typeof createClimb>} Climb */
