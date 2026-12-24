import { createSides } from '../flow/sides.js'
import { createWheel } from '../ui/wheel.js'

/** @typedef {import('../types.js').ContentItem} ContentItem */

/** @param {ContentItem} item @returns {'left' | 'right'} */
const sideOf = (item) => (item.turn === -1 ? 'left' : 'right')

/**
 * "Take the helm": the voice says a way, and the child turns a wheel that way, with a finger or by
 * tapping the side of the wheel. Trains telling left from right by their names.
 *
 * Level settings:
 * - `groups`  stages in a session
 * - `steps`   turns per stage
 * - `guide`   how many turns at the start of every stage are helped: the right side glows from the
 *             beginning, and the answer stays out of the statistics
 * - `away`    the voice names where the danger is ("Danger on the left!") and he steers the other
 *             way. That is a step of thinking more than knowing the word, so it stays out of the
 *             statistics too
 *
 * Both ways are asked equally often and may repeat, so he cannot win by taking turns. After the
 * second mistake the wheel gets stiff the wrong way, besides the usual glow.
 *
 * @type {import('../types.js').Mechanic}
 */
export default {
  id: 'steer',
  layout: 'overlay',
  defaults: { groups: 3, steps: 4, guide: 0, away: false },
  // One item for each way of the wheel.
  supports: (content) =>
    content.items.length === 2 && [-1, 1].every((turn) => content.items.some((item) => item.turn === turn)),
  speaks: ['steer', 'thatWas', 'danger'],

  async run({ board, content, level, session, ctx, scope }) {
    /** @param {-1 | 1} turn */
    const itemFor = (turn) => /** @type {ContentItem} */ (content.items.find((item) => item.turn === turn))
    const wheel = createWheel({
      left: itemFor(-1),
      right: itemFor(1),
      surface: board,
      accepts: () => session.open,
      ctx,
      scope,
    })
    // The buttons show an arrow; a screen reader should say the word.
    for (const [id, tile] of wheel.tiles) tile.setAttribute('aria-label', session.itemPart(id).text)
    board.append(wheel.element)

    const sides = createSides({ rng: ctx.rng, count: level.groups * level.steps })

    session.start({ groups: level.groups })
    for (let group = 0; group < level.groups; group++) {
      await session.beginGroup({ steps: level.steps })
      for (let step = 0; step < level.steps; step++) {
        const turn = sides.next()
        const item = itemFor(turn)
        const other = itemFor(turn === 1 ? -1 : 1)
        const guided = step < level.guide
        const steer = ctx.i18n.parts('steer', { name: session.itemPart(item.id) })

        // It comes up while the voice is speaking: he may turn at once.
        void session.approach({ side: level.away ? sideOf(other) : 'ahead' })
        const { mistakes } = await session.ask({
          expected: item.id,
          tiles: wheel.tiles,
          prompt: level.away ? ctx.i18n.parts('danger', { name: session.itemPart(other.id) }) : steer,
          // With no voice the picture says what the voice would: where the danger is, not where to steer.
          visual: level.away ? `⚠️ ${other.glyph}` : item.glyph,
          announce: 'name',
          echo: true,
          glowAfter: guided ? 0 : undefined,
          record: !guided && !level.away,
          // Away from danger he knew the word and missed the other step: only say which way to steer.
          hint: (got) =>
            level.away
              ? steer
              : [...ctx.i18n.parts('thatWas', { got: session.itemPart(got) }), { text: ' ' }, ...steer],
          onReady: (again) => wheel.ready(again),
          onMistake: (count) => {
            if (count >= 2) wheel.stiff(sideOf(other))
          },
        })
        wheel.stiff(null)
        if (mistakes > 0) sides.miss(turn)
      }
    }
  },
}
