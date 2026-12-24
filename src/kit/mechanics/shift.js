import { h } from '../../engine/dom.js'
import { gsap, play } from '../anim.js'
import { createClimb } from '../flow/climb.js'
import { createTile } from '../ui/tile.js'

/** @typedef {import('../types.js').ItemId} ItemId */
/** @typedef {import('../types.js').ContentItem} ContentItem */

/** How long the lever travels, in seconds: quick, but the way along the gate can be followed. */
const TRAVEL = 0.35

/**
 * "Shift the gears": the items are the slots of a gate, and the child puts the lever into them in
 * their order, up or down. Every item keeps its place on the gate, so only the order is asked.
 *
 * Level settings:
 * - `rounds`  the stages of a session, each `{ from, to }` (item ids): shift through every gear from
 *             `from` to `to`; `to` before `from` shifts down
 * - `slip`    a mistake drops the lever one gear back, at most once for the same gear; the next
 *             mistake there makes the right slot glow instead. `false`: a mistake never costs a gear
 *
 * A gear always sounds the same note, so shifting up climbs the scale and shifting down descends.
 * A child who knows the row may tap faster than the sled moves: his taps are kept and played in turn.
 *
 * @type {import('../types.js').Mechanic}
 */
export default {
  id: 'shift',
  defaults: { rounds: [{ from: 1, to: 5 }], slip: true },
  supports: (content) => content.ordered,
  speaks: ['countUp', 'countDown', 'nextIs', 'stepBack', 'wrongHint'],

  async run({ board, content, level, session, ctx, scope }) {
    /** @type {{ from: ItemId, to: ItemId }[]} */
    const rounds = level.rounds
    /** @param {ItemId} id */
    const placeOf = (id) => content.items.findIndex((item) => item.id === id)

    session.start({ groups: rounds.length })

    for (const round of rounds) {
      const down = placeOf(round.to) < placeOf(round.from)
      const [low, high] = [placeOf(round.from), placeOf(round.to)].sort((a, b) => a - b)
      const slots = content.items.slice(low, high + 1)
      const items = down ? [...slots].reverse() : slots
      const { gate, tiles, shiftTo } = createGate(slots, items[0], scope)
      board.replaceChildren(gate)
      await session.beginGroup({ steps: items.length })

      const visual = `${items[0].glyph} → ${items[items.length - 1].glyph}`
      const task = ctx.i18n.parts(down ? 'countDown' : 'countUp', { name: session.itemPart(items[0].id) })
      const climb = createClimb(items.length)
      let first = true

      while (!climb.done) {
        const item = items[climb.index]
        const tile = /** @type {HTMLElement} */ (tiles.get(item.id))
        const lost = items[climb.index - 1]
        const oneTry = level.slip && climb.canSlip
        const nextIs = ctx.i18n.parts('nextIs', { name: session.itemPart(item.id) })

        const { solved } = await session.ask({
          expected: item.id,
          tiles,
          // The task is said once for the whole gearbox; after that only silence brings a nudge.
          prompt: task,
          reprompt: first ? undefined : nextIs,
          silent: !first,
          visual: climb.helped ? item.glyph : visual,
          // The same rhythm as counting: only the name of the gear.
          announce: 'name',
          // The row is known, so a tap ahead of the sled is an answer, not noise; and so is which gear
          // comes next, so only that one is shown as taken.
          ahead: true,
          upcoming: items.slice(climb.index + 1).map((next) => next.id),
          oneTry,
          glowAfter: climb.helped ? 1 : 2,
          record: !climb.helped,
          hint: oneTry
            ? (got) => [
                ...ctx.i18n.parts('stepBack', { got: session.itemPart(got) }),
                { text: ' ' },
                ...ctx.i18n.parts('nextIs', { name: session.itemPart(lost.id) }),
              ]
            : undefined,
          onCorrect: () => {
            ctx.sfx.note(placeOf(item.id))
            ctx.sfx.play('shift')
            // The slot stays in its place, but leaves the game the moment the lever goes in.
            tile.dataset.done = ''
            shiftTo(item)
          },
        })
        first = false

        if (solved) {
          tiles.delete(item.id)
          climb.right()
          continue
        }

        climb.slip()
        const slot = /** @type {HTMLElement} */ (gate.querySelector(`.tile[data-value="${lost.id}"]`))
        delete slot.dataset.done
        tiles.set(lost.id, slot)
        // Out of the first gear the lever drops into neutral.
        const landing = items[climb.index - 1]
        if (landing) ctx.sfx.note(placeOf(landing.id))
        await Promise.all([session.stepBack(), play(scope, shiftTo(landing))])
      }
    }
  },
}

/**
 * The gate: slots in pairs on both sides of a rail, and the lever. CSS (`.gate`) decides whether the
 * rail runs across or down, from the shape of the board.
 *
 * @param {ContentItem[]} slots in their natural order
 * @param {ContentItem} start the gear the lever waits beside, in neutral
 * @param {import('../../engine/scope.js').Scope} scope
 */
function createGate(slots, start, scope) {
  /** @type {Map<ItemId, HTMLElement>} */
  const tiles = new Map()
  /** @param {HTMLElement} element @param {number} pair @param {number} track 1 and 3 are slots, 2 is the rail */
  function place(element, pair, track) {
    element.style.setProperty('--pair', String(pair))
    element.style.setProperty('--track', String(track))
    return element
  }
  /** @param {ContentItem} item */
  const pairOf = (item) => Math.floor(slots.indexOf(item) / 2) + 1
  /** @param {ContentItem} item */
  const sideOf = (item) => slots.indexOf(item) % 2

  const rail = h('span', { class: 'gate__rail' })
  // A stem covers its slot's track and the rail's, so it starts at track 1 or 2.
  const stems = slots.map((item) =>
    place(h('span', { class: 'gate__stem', data: { side: sideOf(item) } }), pairOf(item), 1 + sideOf(item)),
  )
  for (const item of slots) tiles.set(item.id, place(createTile(item), pairOf(item), 1 + 2 * sideOf(item)))

  const plate = h('span', { class: 'gate__plate' })
  // GSAP carries the mover along the gate; the ball inside is left to CSS, which makes it small in neutral.
  const mover = h('span', { class: 'gate__mover' }, h('span', { class: 'gate__ball' }, plate))
  // The lever repeats the number of a slot: a screen reader should hear the slots only.
  const knob = place(
    h('span', { class: 'gate__knob', attrs: { 'aria-hidden': 'true' }, data: { neutral: '' } }, mover),
    pairOf(start),
    2,
  )
  const gate = h(
    'div',
    { class: 'gate', style: { '--pairs': Math.ceil(slots.length / 2) } },
    rail,
    ...stems,
    ...tiles.values(),
    knob,
  )

  /** @type {gsap.core.Timeline | undefined} */
  let travel
  scope.add(() => travel?.kill())

  /** @param {Element} element */
  function centre(element) {
    const box = element.getBoundingClientRect()
    return { x: box.left + box.width / 2, y: box.top + box.height / 2 }
  }

  /**
   * Move the lever the way a real one goes: out to the rail, along it, into the slot. The grid gives
   * it its new place at once and only the way there is animated, so turning the screen breaks nothing.
   * @param {ContentItem | undefined} item the gear to go into; none is neutral, beside the first gear
   */
  function shiftTo(item) {
    travel?.kill()
    // In a gear the lever is as big as the slot; it grows on the way in and shrinks once back in neutral.
    if (item) delete knob.dataset.neutral
    const from = centre(mover)
    place(knob, pairOf(item ?? start), item ? 1 + 2 * sideOf(item) : 2)
    gsap.set(mover, { x: 0, y: 0 })
    const to = centre(mover)
    const onRail = centre(rail)
    const stem = stems[0].getBoundingClientRect()
    const across = stem.height > stem.width

    const points = [
      from,
      across ? { x: from.x, y: onRail.y } : { x: onRail.x, y: from.y },
      across ? { x: to.x, y: onRail.y } : { x: onRail.x, y: to.y },
      to,
    ]
    const legs = points.slice(1).map((point, i) => Math.hypot(point.x - points[i].x, point.y - points[i].y))
    const way = legs.reduce((sum, leg) => sum + leg, 0) || 1

    gsap.set(mover, { x: from.x - to.x, y: from.y - to.y })
    const timeline = gsap.timeline()
    legs.forEach((leg, i) => {
      if (leg < 1) return
      timeline.to(mover, {
        x: points[i + 1].x - to.x,
        y: points[i + 1].y - to.y,
        duration: (TRAVEL * leg) / way,
        ease: 'sine.inOut',
      })
    })
    // The number shows once the gear is in.
    timeline.call(() => {
      if (!item) knob.dataset.neutral = ''
      plate.textContent = item?.glyph ?? ''
      if (item && item.glyph.length > 1) plate.dataset.wide = ''
      else delete plate.dataset.wide
    })
    travel = timeline
    return timeline
  }

  return { gate, tiles, shiftTo }
}
