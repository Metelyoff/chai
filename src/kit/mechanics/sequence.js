import { h } from '../../engine/dom.js'
import { pickDistractors } from '../../engine/picker.js'
import { createTiles } from '../ui/tile.js'

/**
 * "What comes next": the child taps the items in their order, up or down, and at a harder
 * level finds the one that is missing from the row. Trains the order itself.
 *
 * Level settings:
 * - `rounds`  the stages of a session, each one of
 *     `{ type: 'order', from, to }`           tap every item from `from` to `to` in order;
 *                                             `to` before `from` counts down
 *     `{ type: 'missing', from, to, count }`  the row `from`…`to` with one item hidden,
 *                                             pick the missing one among three, `count` times
 *
 * Every right tap plays the next note of a scale, so counting up climbs and counting down descends.
 *
 * @type {import('../types.js').Mechanic}
 */
export default {
  id: 'sequence',
  defaults: { rounds: [{ type: 'order', from: 1, to: 5 }] },
  supports: (content) => content.ordered,
  speaks: ['countUp', 'countDown', 'nextIs', 'found', 'wrongHint'],

  async run({ board, content, level, session, ctx }) {
    /** @type {{ type: 'order' | 'missing', from: import('../types.js').ItemId, to: import('../types.js').ItemId, count?: number }[]} */
    const rounds = level.rounds

    /** The items between two ids, in the direction asked for. */
    const range = (/** @type {import('../types.js').ItemId} */ from, /** @type {import('../types.js').ItemId} */ to) => {
      const a = content.items.findIndex((item) => item.id === from)
      const b = content.items.findIndex((item) => item.id === to)
      const slice = content.items.slice(Math.min(a, b), Math.max(a, b) + 1)
      return a <= b ? slice : slice.reverse()
    }

    session.start({ groups: rounds.length })

    for (const round of rounds) {
      const items = range(round.from, round.to)

      if (round.type === 'order') {
        const down = items.length > 1 && content.items.indexOf(items[0]) > content.items.indexOf(items[1])
        const { grid, tiles } = createTiles(ctx.rng.shuffle(items))
        board.replaceChildren(grid)
        await session.beginGroup({ steps: items.length })

        for (const [index, item] of items.entries()) {
          const name = session.itemPart(item.id)
          await session.ask({
            expected: item.id,
            tiles,
            // The task is said once for the whole row; after that only silence brings a nudge.
            prompt: ctx.i18n.parts(down ? 'countDown' : 'countUp', { name }),
            reprompt: index === 0 ? undefined : ctx.i18n.parts('nextIs', { name }),
            silent: index > 0,
            visual: `${items[0].glyph} → ${items[items.length - 1].glyph}`,
            // "One, two, three" is a rhythm: a "yes" before every number would break it.
            announce: 'name',
            onCorrect: () => ctx.sfx.note(down ? items.length - index : index + 1),
          })
          // Answered tiles stay in place, so nothing jumps, but leave the game.
          const tile = tiles.get(item.id)
          if (tile) tile.dataset.done = ''
          tiles.delete(item.id)
        }
        continue
      }

      const count = round.count ?? 3
      await session.beginGroup({ steps: count })
      /** @type {import('../types.js').ContentItem | undefined} */
      let previous
      for (let step = 0; step < count; step++) {
        const target = ctx.rng.pick(items.filter((item) => item !== previous))
        previous = target

        const cells = items.map((item) =>
          h('span', {
            class: 'strip__cell',
            text: item === target ? '?' : item.glyph,
            data: { gap: item === target ? '' : undefined, wide: item.glyph.length > 1 ? '' : undefined },
          }),
        )
        const gap = cells[items.indexOf(target)]
        const wrong = pickDistractors({
          target: target.id,
          pool: items.map((item) => item.id),
          count: 2,
          rng: ctx.rng,
          mode: 'near',
          confusables: content.confusables,
        })
        // Choices in their natural order: only the number changes between tasks, not the layout.
        const choices = content.items.filter((item) => item === target || wrong.includes(item.id))
        const { grid, tiles } = createTiles(choices)
        board.replaceChildren(
          h(
            'div',
            { class: 'split' },
            h('div', { class: 'split__top' }, h('div', { class: 'strip', data: { count: items.length } }, ...cells)),
            h('div', { class: 'split__bottom' }, grid),
          ),
        )

        await session.ask({
          expected: target.id,
          tiles,
          prompt: ctx.i18n.parts('missing'),
          visual: '?',
          onCorrect: () => {
            ctx.sfx.play('correct')
            gap.textContent = target.glyph
            gap.dataset.found = ''
          },
        })
      }
    }
  },
}
