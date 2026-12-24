import { cancelPress, h } from '../../engine/dom.js'
import { gsap } from '../anim.js'
import { createTile } from './tile.js'

/** @typedef {import('../types.js').ItemId} ItemId */
/** @typedef {import('../types.js').ContentItem} ContentItem */
/** @typedef {'left' | 'right'} Side */

/** The wheel answers when it is turned this far, in degrees. */
export const ANSWER_AT = 40
/** It never turns further than this, however far the hand goes. */
const MAX_ANGLE = 90
/** The pull that turns it half of that way, in widths of the wheel. A stiff side needs five times more. */
const HALF_PULL = 0.5
const STIFF = 5
/** Closer to the middle than this it counts as let go, and may answer again. */
const DEAD_ZONE = 6
/** How far a finger slides before it is turning the wheel, in px. */
const SLIDE = 10
/** The same for one that came down on a button: up to here `onTap` takes it for a tap. Small hands slide. */
const SLIDE_ON_BUTTON = 24
/** The wood creaks once it is turned this far. */
const CREAK_AT = 15
/** How far a tap on a side turns it. */
const TAP_ANGLE = ANSWER_AT + 10
/** A hand that has not moved for this long is lying there, and gives the wheel to the next one. */
const STALE_MS = 3000

/**
 * The spring of the wheel: how far it turns for a pull of the hand. The further, the harder.
 * @param {number} pull in widths of the wheel, negative to the left
 * @param {boolean} [stiff]
 * @returns {number} degrees
 */
export function resist(pull, stiff = false) {
  const half = stiff ? HALF_PULL * STIFF : HALF_PULL
  return (MAX_ANGLE * pull) / (Math.abs(pull) + half)
}

/** The pull that holds the wheel at this angle: `resist` the other way round. @param {number} angle @param {boolean} [stiff] */
export function pullFor(angle, stiff = false) {
  const half = stiff ? HALF_PULL * STIFF : HALF_PULL
  return (half * angle) / (MAX_ANGLE - Math.abs(angle))
}

/** Asked for less motion: it goes back without swinging. */
const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * The picture, turned about its middle. One spoke, the king spoke, has the colour of the hub, so the
 * turning can be seen. Colours come from CSS: --wheel-wood, --wheel-rim, --wheel-hub.
 */
const SPOKES = Array.from(
  { length: 8 },
  (_, i) => `<g transform="rotate(${i * 45})"${i ? '' : ' class="wheel__king"'}>
    <rect x="-2.6" y="-40" width="5.2" height="34" rx="1.5"/>
    <path d="M-2.4-38h4.8l1.3-6.5a3.7 3.7 0 1 0-7.4 0z"/></g>`,
).join('')
const PICTURE = `<svg viewBox="-50 -50 100 100">
  <g class="wheel__wood">${SPOKES}</g>
  <circle class="wheel__rim" r="30"/><circle class="wheel__band" r="30"/>
  <circle class="wheel__boss" r="11"/><circle class="wheel__hub" r="6.5"/>
</svg>`

/**
 * A ship's wheel on a spring, between two buttons. The child turns it with a finger or taps a side:
 * both give the same answer and look the same.
 *
 * The hand may take hold anywhere on `surface`, and only its way left or right counts: to the left
 * is always to the left. Turned far enough, the wheel clicks and presses the button of that side
 * (`tile.click()`), so whoever listens to the buttons needs to know nothing about turning. One pull
 * gives one answer. A pull that comes when no answer is taken is not lost: held till `ready`, it
 * counts then. After a wrong answer the same hand may turn the wheel back and over to the other side.
 *
 * A pull that begins on a button, goes its way and ends too soon was meant for the button: near the
 * edge of a phone there is no room for more.
 *
 * It does not know what the sides mean. Skin: `--wheel-wood`, `--wheel-rim`, `--wheel-hub`.
 *
 * @param {object} deps
 * @param {ContentItem} deps.left what the left button shows
 * @param {ContentItem} deps.right
 * @param {HTMLElement} deps.surface where a hand may take hold of it, usually the board
 * @param {() => boolean} [deps.accepts] is an answer given now taken? (`session.open`)
 * @param {import('../types.js').Services} deps.ctx
 * @param {import('../../engine/scope.js').Scope} deps.scope
 */
export function createWheel({ left, right, surface, accepts = () => true, ctx, scope }) {
  const sides = { left: createTile(left), right: createTile(right) }
  const dial = h('span', { class: 'wheel__dial', html: PICTURE })
  const element = h(
    'div',
    { class: 'wheel' },
    sides.left,
    // The buttons say it all: a screen reader should not hear the picture.
    h('span', { class: 'wheel__box', attrs: { 'aria-hidden': 'true' } }, dial),
    sides.right,
  )

  /** Where it stands now, in degrees; GSAP moves it when nobody holds it. */
  const state = { angle: 0 }
  /** It has been back in the middle since its last answer. */
  let armed = true
  /** @type {Side | null} */
  let stiffSide = null
  /** @type {gsap.core.Animation | undefined} */
  let motion

  /**
   * The hand on the wheel. It came down at `downX`, on the button `from`; the turning began at `startX`,
   * when the wheel had `pull`. `early`: turned far enough before an answer was taken; `spent`: it gave one.
   * @type {{ id: number, from: Side | null, downX: number, startX: number, markX: number, movedAt: number,
   *   turning: boolean, pull: number, width: number, stiff: Side | null, creaked: boolean, early: boolean,
   *   spent: boolean } | null}
   */
  let hand = null

  /** @param {number} angle @returns {Side} */
  const sideOf = (angle) => (angle < 0 ? 'left' : 'right')

  let drawn = 0
  function draw() {
    gsap.set(dial, { rotation: state.angle })
    // A quick hand jumps over the middle between two frames.
    const crossed = state.angle * drawn < 0
    if (crossed || Math.abs(state.angle) < DEAD_ZONE) {
      armed = true
      if (hand) hand.early = false
    }
    drawn = state.angle
  }

  /** The spring takes it back to the middle. */
  function springBack() {
    return gsap.to(
      state,
      calm()
        ? { angle: 0, duration: 0.4, ease: 'power2.out', onUpdate: draw }
        : { angle: 0, duration: 1.1, ease: 'elastic.out(1, 0.45)', onUpdate: draw },
    )
  }

  /** @param {PointerEvent} event */
  function down(event) {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    const now = Date.now()
    // A hand that turns the wheel keeps it; one that only lies on the screen does not.
    if (hand?.turning && now - hand.movedAt < STALE_MS) return
    letGo()
    const target = /** @type {Node} */ (event.target)
    hand = {
      id: event.pointerId,
      from: sides.left.contains(target) ? 'left' : sides.right.contains(target) ? 'right' : null,
      downX: event.clientX,
      startX: event.clientX,
      markX: event.clientX,
      movedAt: now,
      turning: false,
      pull: 0,
      // Measured once, before anything moves.
      width: dial.offsetWidth || 1,
      stiff: stiffSide,
      creaked: false,
      early: false,
      spent: false,
    }
  }

  /** @param {PointerEvent} event */
  function move(event) {
    if (!hand || event.pointerId !== hand.id) return
    const way = event.clientX - hand.startX
    if (!hand.turning) {
      const slide = hand.from ? SLIDE_ON_BUTTON : SLIDE
      if (Math.abs(way) < slide) return
      hand.turning = true
      // From here on it is a pull and not a tap, whichever button it began on.
      cancelPress()
      try {
        surface.setPointerCapture(event.pointerId)
      } catch {
        // The finger is already gone; its `pointerup` is on the way.
      }
      motion?.kill()
      hand.startX += Math.sign(way) * slide
      hand.pull = pullFor(state.angle, hand.stiff === sideOf(state.angle))
    }
    // The trembling of a hand that lies there is not turning.
    if (Math.abs(event.clientX - hand.markX) > 4) {
      hand.markX = event.clientX
      hand.movedAt = Date.now()
    }

    const pull = hand.pull + (event.clientX - hand.startX) / hand.width
    state.angle = resist(pull, hand.stiff === sideOf(pull))
    draw()

    if (Math.abs(state.angle) >= CREAK_AT && !hand.creaked) {
      hand.creaked = true
      ctx.sfx.play('creak')
    }
    answer(false)
  }

  /**
   * Turned far enough: press the button of that side, if that is an answer now.
   * @param {boolean} waited the moment has come for a hand that was too early
   */
  function answer(waited) {
    if (!hand?.turning) return
    if (Math.abs(state.angle) < ANSWER_AT) {
      hand.early = false
      return
    }
    if (!armed || hand.spent) return
    if (!accepts()) {
      hand.early = true
      return
    }
    if (hand.early && !waited) return
    hand.spent = true
    armed = false
    ctx.sfx.play('click')
    sides[sideOf(state.angle)].click()
  }

  function letGo() {
    const turning = hand?.turning
    hand = null
    if (!turning) return
    motion?.kill()
    motion = springBack()
  }

  /** A side was tapped: the wheel turns that way by itself, and back. @param {Side} side */
  function tapped(side) {
    // Its own click, or a hand is on it: it is turned already.
    if (hand?.turning) return
    motion?.kill()
    motion = gsap
      .timeline()
      .to(state, {
        angle: side === 'left' ? -TAP_ANGLE : TAP_ANGLE,
        duration: calm() ? 0.3 : 0.2,
        ease: 'power2.out',
        onUpdate: draw,
      })
      // Caught out there it is not a pull that went so far.
      .call(() => {
        armed = false
      })
      .add(springBack())
  }

  /** @param {PointerEvent} event */
  const up = (event) => {
    if (event.pointerId !== hand?.id) return
    const { from, downX, turning, spent } = hand
    const short = turning && !spent && Math.abs(state.angle) < ANSWER_AT
    const way = event.clientX - downX
    letGo()
    if (event.type === 'pointerup' && short && from && way !== 0 && sideOf(way) === from) sides[from].click()
  }
  scope.on(surface, 'pointerdown', down)
  // On the window: the hand may leave the surface before it is known to be turning the wheel.
  scope.on(window, 'pointermove', move)
  scope.on(window, 'pointerup', up)
  scope.on(window, 'pointercancel', up)
  // The release of a hand may never come once the app is in the background.
  scope.on(document, 'visibilitychange', letGo)
  scope.on(sides.left, 'tapped', () => tapped('left'))
  scope.on(sides.right, 'tapped', () => tapped('right'))
  scope.add(() => motion?.kill())

  return {
    element,
    /** The two buttons, for `session.ask`. @type {Map<ItemId, HTMLElement>} */
    tiles: new Map([
      [left.id, sides.left],
      [right.id, sides.right],
    ]),
    /**
     * Answers are taken now. A wheel that is held turned gives its answer.
     * @param {boolean} again after a mistake: the hand that made it may try once more, by way of the middle
     */
    ready(again) {
      if (again && hand) hand.spent = false
      answer(true)
    },
    /**
     * Make a side much harder to turn to, from the next pull on. The button of that side still works.
     * @param {Side | null} side null: both sides are easy again
     */
    stiff(side) {
      stiffSide = side
      if (side) element.dataset.stiff = side
      else delete element.dataset.stiff
    },
  }
}

/** @typedef {ReturnType<typeof createWheel>} Wheel */
