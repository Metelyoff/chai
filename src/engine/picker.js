/** @typedef {string | number} ItemId */
/** @typedef {{ seen: number, ok: number }} ItemStat */

/**
 * Decides what to ask next. Items the child got wrong before come back more often,
 * every item still comes up, and the same item is never asked twice in a row.
 *
 * @param {object} options
 * @param {readonly ItemId[]} options.ids
 * @param {import('./rng.js').Rng} options.rng
 * @param {Record<string, ItemStat>} [options.stats] first-attempt history from earlier sessions
 * @param {Record<string, number>} [options.weights] base weight per id (default 1)
 */
export function createPicker({ ids, rng, stats = {}, weights = {} }) {
  /** @type {Map<ItemId, number>} */
  const sessionMisses = new Map()
  /** @type {ItemId | undefined} */
  let previous

  /** @param {ItemId} id */
  function weightOf(id) {
    const base = weights[String(id)] ?? 1
    const stat = stats[String(id)]
    const errorRate = stat && stat.seen > 0 ? (stat.seen - stat.ok) / stat.seen : 0
    return base * (1 + 3 * errorRate) + Math.min(2, sessionMisses.get(id) ?? 0)
  }

  return {
    /** @returns {ItemId} */
    next() {
      const candidates = ids.length > 1 ? ids.filter((id) => id !== previous) : [...ids]
      previous = rng.weighted(candidates, candidates.map(weightOf))
      return previous
    },
    /** Tell the picker the child just got this one wrong. @param {ItemId} id */
    miss(id) {
      sessionMisses.set(id, (sessionMisses.get(id) ?? 0) + 1)
    },
  }
}

/**
 * Wrong answers to show next to the right one.
 * `near` picks the hardest ones first: what the target is usually confused with, then its neighbours.
 *
 * @param {object} options
 * @param {ItemId} options.target
 * @param {readonly ItemId[]} options.pool in their natural order
 * @param {number} options.count
 * @param {import('./rng.js').Rng} options.rng
 * @param {'any' | 'near'} [options.mode]
 * @param {readonly (readonly ItemId[])[]} [options.confusables] groups that look or sound alike
 * @returns {ItemId[]}
 */
export function pickDistractors({ target, pool, count, rng, mode = 'any', confusables = [] }) {
  const others = pool.filter((id) => id !== target)
  if (mode === 'any') return rng.shuffle(others).slice(0, count)

  const index = pool.indexOf(target)
  /** @param {number} distance */
  const neighbours = (distance) =>
    [pool[index - distance], pool[index + distance]].filter((id) => id !== undefined && index >= 0)
  const partners = confusables.filter((group) => group.includes(target)).flat()

  /** @type {ItemId[]} */
  const ordered = []
  for (const tier of [partners, neighbours(1), neighbours(2), others]) {
    for (const id of rng.shuffle(tier)) {
      if (id !== target && others.includes(id) && !ordered.includes(id)) ordered.push(id)
    }
  }
  return ordered.slice(0, count)
}
