import { h, icon, onTap } from '../../engine/dom.js'
import { createPicker, pickDistractors } from '../../engine/picker.js'
import { gsap } from '../anim.js'
import { createTiles } from '../ui/tile.js'

/**
 * "How many": a pile of things and a few numbers; the child counts the things and taps the number.
 * Tapping a thing counts it aloud and moves it into the basket, the way children are taught to
 * count: touch, say, move aside. The last number said is the answer.
 * Trains the link between a quantity and its numeral.
 *
 * Level settings:
 * - `min`, `max`     the smallest and the largest quantity asked
 * - `choices`        how many number tiles are shown
 * - `distractors`    `any` for random wrong numbers, `near` for the neighbours and the look-alikes
 * - `groups`, `steps`  stages in a session and questions per stage
 *
 * After the first mistake the pile comes back to be counted again; after the second the right
 * number glows and the game counts the pile aloud itself, one thing at a time.
 *
 * @type {import('../types.js').Mechanic}
 */
export default {
  id: 'count',
  defaults: { min: 1, max: 5, choices: 3, distractors: 'any', groups: 3, steps: 2 },
  supports: (content) => content.countable,
  speaks: ['found', 'countAgain'],

  async run({ board, content, theme, level, session, ctx, scope }) {
    const pool = content.items.filter(
      (item) => item.value !== undefined && item.value >= level.min && item.value <= level.max,
    )
    const picker = createPicker({
      ids: pool.map((item) => item.id),
      rng: ctx.rng,
      stats: ctx.progress.itemStats(ctx.i18n.lang, content.id),
    })
    /** The item that stands for a quantity. @param {number} quantity */
    const itemFor = (quantity) => content.items.find((item) => item.value === quantity)

    session.start({ groups: level.groups })
    for (let group = 0; group < level.groups; group++) {
      await session.beginGroup({ steps: level.steps })
      for (let step = 0; step < level.steps; step++) {
        const id = picker.next()
        const quantity = pool.find((item) => item.id === id)?.value ?? 1

        const things = Array.from({ length: quantity }, () =>
          h('button', { class: 'countable', attrs: { type: 'button' } }, icon(theme.countable.icon)),
        )
        const basket = h('div', { class: 'basket' }, icon(theme.countable.collector))
        const wrong = pickDistractors({
          target: id,
          pool: pool.map((item) => item.id),
          count: level.choices - 1,
          rng: ctx.rng,
          mode: level.distractors,
          confusables: content.confusables,
        })
        // Numbers in their natural order: the only thing that changes between tasks is the quantity.
        const { grid, tiles } = createTiles(pool.filter((item) => item.id === id || wrong.includes(item.id)))
        board.replaceChildren(
          h(
            'div',
            { class: 'split' },
            h(
              'div',
              { class: 'split__top' },
              // Two rows of five at most, like a ten-frame; up to five things stay in one row.
              h('div', { class: 'counting' }, h('div', { class: 'pile', data: { rows: level.max > 5 ? 2 : 1 } }, ...things), basket),
            ),
            h('div', { class: 'split__bottom' }, grid),
          ),
        )

        let counted = 0
        let showing = false
        /** Changes when a guided count must stop: another one began, or the answer was given. */
        let demo = 0

        /** Touch, say, move aside. @param {HTMLElement} thing */
        function countOne(thing) {
          if (thing.dataset.counted !== undefined) return
          counted += 1
          thing.dataset.counted = ''
          session.busy()
          ctx.sfx.note(counted)
          const item = itemFor(counted)
          if (item) void ctx.voice.say(ctx.i18n.lang, [session.itemPart(item.id)])
          const from = thing.getBoundingClientRect()
          const to = basket.getBoundingClientRect()
          gsap.to(thing, {
            x: to.left + to.width / 2 - (from.left + from.width / 2),
            y: to.top + to.height / 2 - (from.top + from.height / 2),
            scale: 0.35,
            opacity: 0,
            duration: 0.45,
            ease: 'power2.in',
          })
          gsap.to(basket, { keyframes: { scale: [1, 1.14, 1] }, duration: 0.3, delay: 0.4 })
        }

        function putBack() {
          counted = 0
          for (const thing of things) delete thing.dataset.counted
          gsap.to(things, { x: 0, y: 0, scale: 1, opacity: 1, duration: 0.3, ease: 'power2.out' })
        }

        /**
         * The game counts the pile itself, slowly, one thing at a time.
         * The numbers stay tappable meanwhile: a child who has seen enough may answer at once.
         */
        async function countTogether() {
          const mine = ++demo
          showing = true
          putBack()
          await scope.delay(900)
          for (const thing of things) {
            if (mine !== demo) return
            countOne(thing)
            await scope.delay(800)
          }
          if (mine === demo) showing = false
        }

        const offs = things.map((thing) =>
          onTap(thing, () => {
            if (!showing) countOne(thing)
          }),
        )
        const stop = scope.add(() => {
          offs.forEach((off) => off())
          gsap.killTweensOf([...things, basket])
        })

        const { mistakes } = await session.ask({
          expected: id,
          tiles,
          prompt: ctx.i18n.parts('howMany'),
          // The cause of a mistake here is the count, so the hint is about counting, not about the numeral.
          hint: (got, made) =>
            made === 1 ? ctx.i18n.parts('countAgain', { got: session.itemPart(got) }) : ctx.i18n.parts('countTogether'),
          onMistake: (made) => {
            if (made === 1) putBack()
            // Not waited for; it ends by itself, or with the screen.
            else countTogether().catch(() => {})
          },
          onCorrect: () => {
            demo += 1
            ctx.sfx.play('correct')
          },
        })
        stop()
        if (mistakes > 0) picker.miss(id)
      }
    }
  },
}
