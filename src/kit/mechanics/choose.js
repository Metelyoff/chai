import { createPicker } from '../../engine/picker.js'
import { createTiles } from '../ui/tile.js'

/**
 * "Hear it, find it": the voice names an item, the child taps it among all the tiles.
 * Trains recognising a symbol by its name.
 *
 * Level settings:
 * - `pool`     ids on the board, in board order (default: every item of the content)
 * - `shuffle`  put the tiles in a random order, so the place no longer gives the answer away
 * - `groups`   stages in a session (chests to open)
 * - `steps`    answers per stage (digits of the code)
 * - `weights`  how often an id is asked compared to the others, e.g. `{ 0: 0.35 }`
 *
 * @type {import('../types.js').Mechanic}
 */
export default {
  id: 'choose',
  defaults: { pool: null, shuffle: false, groups: 3, steps: 3, weights: {} },
  // With two items the picker never repeats one, so it strictly alternates: a child could win without listening.
  supports: (content) => content.items.length >= 3,
  speaks: ['find', 'found', 'wrongHint'],

  async run({ board, content, level, session, ctx }) {
    /** @type {import('../types.js').ItemId[]} */
    const ids = level.pool ?? content.items.map((item) => item.id)
    const items = ids.flatMap((id) => content.items.find((item) => item.id === id) ?? [])
    const { grid, tiles } = createTiles(level.shuffle ? ctx.rng.shuffle(items) : items)
    board.append(grid)

    // What he got wrong in earlier sessions, in this language, comes up more often.
    const picker = createPicker({
      ids: items.map((item) => item.id),
      rng: ctx.rng,
      stats: ctx.progress.itemStats(ctx.i18n.lang, content.id),
      weights: level.weights,
    })

    session.start({ groups: level.groups })
    for (let group = 0; group < level.groups; group++) {
      await session.beginGroup({ steps: level.steps })
      for (let step = 0; step < level.steps; step++) {
        const id = picker.next()
        const glyph = items.find((item) => item.id === id)?.glyph
        const { mistakes } = await session.ask({
          expected: id,
          tiles,
          prompt: ctx.i18n.parts('find', { name: session.itemPart(id) }),
          visual: glyph,
        })
        if (mistakes > 0) picker.miss(id)
      }
    }
  },
}
