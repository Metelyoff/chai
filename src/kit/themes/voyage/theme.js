import fishIcon from '~icons/fluent-emoji-flat/tropical-fish'
import { gsap, pop, wobble } from '../../anim.js'
import { buildScene, cover, FISH_BARREL, landmarkArt, OBSTACLES, setLeg, setRoute } from './scene.js'
import './theme.css'

/** @typedef {import('../../types.js').SceneRefs} SceneRefs */
/** @typedef {-1 | 0 | 1} Turn to the left, straight on, to the right */

/** Points of the parrot's drawing (see scene.js) that its parts turn about. */
const NECK = '46 44'
const JAW = '28 39'
const EYE = '35 29'
const SHOULDERS = ['29 50', '56 48']
/** The middle of the compass. */
const DIAL = '40 28'

/** Asked for less motion: the sea does not roll and nothing rushes by; things only come and go. */
const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Which way the ship turns for an answer: towards the tile that was tapped, as seen on the screen.
 * A tile in the middle turns it nowhere. When the board lies beside the scene and not under or over
 * it (a split screen held sideways), every tile is to the right of the scene: there the middle of
 * the board counts instead.
 *
 * @param {SceneRefs} refs
 * @param {HTMLElement} tile
 * @returns {Turn}
 */
function turnOf(refs, tile) {
  const at = tile.getBoundingClientRect()
  const x = at.left + at.width / 2
  let frame = refs.scene.getBoundingClientRect()
  if (x > frame.right || x < frame.left) frame = (tile.closest('.stage__board') ?? refs.scene).getBoundingClientRect()
  const aside = x - (frame.left + frame.width / 2)
  if (Math.abs(aside) < at.width * 0.35) return 0
  return aside < 0 ? -1 : 1
}

/** How big the island ahead has become. @param {number} way the part of the voyage that is done, 0 to 1 */
const isleAt = (way) => 0.5 + 0.65 * way

/** The part of the voyage that is done. @param {number} group @param {number} groups @param {number} step @param {number} steps */
const wayOf = (group, groups, step, steps) =>
  Math.min(1, (group + (steps > 0 ? Math.min(1, step / steps) : 1)) / Math.max(1, groups))

/**
 * The boat on the map and the line behind it.
 * @param {SceneRefs} refs @param {number} way @param {number} duration @param {string} [ease]
 */
const sailTo = (refs, way, duration, ease = 'power2.inOut') =>
  gsap
    .timeline()
    .to(refs.carrier, { xPercent: way * 100, duration, ease }, 0)
    .to(refs.sailed, { scaleX: way, duration, ease }, 0)

/** The parrot flaps. @param {SceneRefs} refs @param {number} [times] */
function flap(refs, times = 1) {
  const beats = Array.from({ length: times * 2 + 1 }, (_, index) => index % 2)
  const duration = 0.22 * times
  return gsap
    .timeline()
    .to(refs.wingLeft, { keyframes: { rotation: beats.map((up) => up * 62) }, svgOrigin: SHOULDERS[0], duration }, 0)
    .to(refs.wingRight, { keyframes: { rotation: beats.map((up) => up * -62) }, svgOrigin: SHOULDERS[1], duration }, 0)
}

/** @param {SceneRefs} refs @param {number} [height] in percent of the parrot */
const hop = (refs, height = 14) =>
  gsap
    .timeline()
    .to(refs.parrot, { yPercent: -height, duration: 0.14, ease: 'power2.out' })
    .to(refs.parrot, { yPercent: 0, duration: 0.28, ease: 'bounce.out' })

/**
 * The ship turns: the sea rolls and slides the other way, near waves farther than far ones, and the
 * deck leans into the turn. Straight on, the bow only dips.
 * @param {SceneRefs} refs @param {Turn} turn
 */
function steer(refs, turn) {
  const timeline = gsap
    .timeline()
    .to(refs.needle, { rotation: turn * 70, svgOrigin: DIAL, duration: 0.28, ease: 'power2.out' }, 0)
    .to(refs.needle, { rotation: 0, svgOrigin: DIAL, duration: 0.44, ease: 'back.out(2.5)' }, 0.28)
  if (calm()) return timeline
  if (turn === 0) {
    return timeline
      .to(refs.view, { keyframes: { yPercent: [0, 1.8, -0.8, 0] }, duration: 0.6, ease: 'sine.inOut' }, 0)
      .to(refs.ship, { keyframes: { yPercent: [0, 1.2, -0.4, 0] }, duration: 0.6, ease: 'sine.inOut' }, 0)
  }
  const width = refs.scene.clientWidth
  const away = -turn
  timeline
    .to(refs.view, { rotation: away * 3.4, x: away * width * 0.03, duration: 0.28, ease: 'power2.out' }, 0)
    .to(refs.view, { rotation: 0, x: 0, duration: 0.44, ease: 'back.out(1.5)' }, 0.28)
    .to(refs.ship, { rotation: turn * 1.1, duration: 0.28, ease: 'power2.out' }, 0)
    .to(refs.ship, { rotation: 0, duration: 0.44, ease: 'back.out(1.5)' }, 0.28)
  refs.swells.forEach((/** @type {HTMLElement} */ swell, /** @type {number} */ index) => {
    timeline
      .to(swell, { x: away * width * 0.006 * (index + 1), duration: 0.28, ease: 'power2.out' }, 0)
      .to(swell, { x: 0, duration: 0.44, ease: 'sine.inOut' }, 0.28)
  })
  return timeline
}

/**
 * What stands in the way is left behind on the side the ship turned from; straight on, it dives.
 * Does nothing when nothing came up: most mechanics never call `approach`.
 * @param {SceneRefs} refs @param {Turn} turn
 */
function leaveBehind(refs, turn) {
  const { state, obstacle, puffs } = refs
  const timeline = gsap.timeline()
  if (!state.up) return timeline
  // It may still be coming up: from wherever it has got to, it goes.
  state.coming?.kill()
  state.up = false
  timeline.to(puffs, { opacity: 0, duration: 0.2 }, 0)
  if (calm()) return timeline.to(obstacle, { opacity: 0, duration: 0.35 }, 0)
  if (turn === 0) {
    return timeline.to(obstacle, { yPercent: 55, opacity: 0, duration: 0.5, ease: 'power2.in' }, 0)
  }
  const width = refs.scene.clientWidth
  return timeline
    .to(obstacle, { x: -turn * width * 0.85, duration: 0.62, ease: 'power2.in' }, 0)
    .to(obstacle, { scale: 1.6, rotation: -turn * 9, duration: 0.62, ease: 'power1.in' }, 0)
    .to(obstacle, { opacity: 0, duration: 0.14 }, 0.5)
}

/**
 * Drops fly up from a point and fall.
 * @param {SceneRefs} refs @param {number} x from the middle, in px @param {number} reach in px
 */
function spray(refs, x, reach) {
  const timeline = gsap.timeline()
  refs.drops.forEach((/** @type {HTMLElement} */ drop, /** @type {number} */ index) => {
    const aside = (index / (refs.drops.length - 1) - 0.5) * 2
    const top = -reach * (0.75 + 0.25 * ((index * 5) % 4))
    timeline
      .set(drop, { x, y: 0, scale: 0.6, rotation: aside * 25, opacity: 1 }, 0)
      .to(drop, { x: x + aside * reach * 0.9, duration: 0.62, ease: 'none' }, 0)
      .to(drop, { y: top, scale: 1, duration: 0.27, ease: 'power2.out' }, 0)
      .to(drop, { y: reach * 0.25, duration: 0.35, ease: 'power2.in' }, 0.27)
      .to(drop, { opacity: 0, duration: 0.12 }, 0.5)
  })
  return timeline
}

/**
 * A pirate ship sails to the island of treasure, seen from behind its wheel. Every stage is a leg of
 * the voyage: each right answer turns the ship towards the tile that was tapped and takes the boat on
 * the map one mark further; the last one of a leg passes a landmark, and the voyage ends at the
 * island. A mechanic may bring something up out of the haze before a question (`approach`): the ship
 * swings past it. A mistake is only a splash, and the parrot in the corner gets wet.
 *
 * The scene knows nothing of what is taught: which way it turns comes from where the tile is on the
 * screen, and the parrot repeats words it was never told (`echo`).
 *
 * @type {import('../../types.js').Theme}
 */
export default {
  id: 'voyage',
  cover,
  countable: { icon: fishIcon, collector: FISH_BARREL },
  // The scene can be the whole screen, with the board of an `overlay` mechanic laid over it.
  backdrop: true,
  // The parrot repeats the word twice, fast and high.
  echo: { rate: 1.5, times: 2 },
  // Settled with the user and due to be recorded: do not reword.
  phrases: {
    intro: { uk: 'Веди корабель до острова!', en: 'Sail the ship to the island!', cs: 'Doplav loď na ostrov!' },
    groupDone: { uk: 'Пройшли!', en: 'We made it past!', cs: 'Propluli jsme!' },
    win: { uk: 'Острів скарбів!', en: 'Treasure island!', cs: 'Ostrov pokladů!' },
  },

  build(scene) {
    const refs = buildScene(scene)
    gsap.set(refs.island, { scale: isleAt(0) })
    gsap.set(refs.sailed, { scaleX: 0 })
    return {
      ...refs,
      /** `up`: something is in the way; `last`: what it was, so the next is another; `coming`: its entrance. */
      state: { up: false, last: '', coming: /** @type {gsap.core.Timeline | null} */ (null) },
    }
  },

  // Timelines move only transforms and opacity, and stay short: the child is waiting to go on.
  timelines: {
    /** A new leg: its marks appear on the map and the ship gets under way. */
    enter(refs, { group, groups, steps }, ctx) {
      const timeline = gsap.timeline()
      if (group === 0) {
        setRoute(refs, groups, steps)
        timeline.fromTo(refs.route, { yPercent: -60, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.4, ease: 'back.out(1.6)' }, 0)
      } else setLeg(refs, group, steps)
      // What nobody cleared does not sail into the next leg.
      if (refs.state.up) timeline.add(leaveBehind(refs, 0), 0)
      const way = wayOf(group, groups, 0, steps)
      const marks = refs.legs.children[group]?.children ?? []
      if (marks.length) {
        timeline.fromTo(marks, { scale: 0 }, { scale: 1, duration: 0.2, stagger: { amount: 0.25 }, ease: 'back.out(3)' }, 0.1)
      }
      return timeline
        .call(() => ctx.sfx.play('creak'), [], 0)
        .add(sailTo(refs, way, 0.3), 0)
        .to(refs.island, { scale: isleAt(way), duration: 0.4, ease: 'power2.out' }, 0)
        .add(steer(refs, 0), 0)
        .add(hop(refs, 10), 0.1)
        .add(flap(refs), 0.1)
    },

    /** Something comes up out of the haze: another thing than the last time. */
    approach(refs, { side }, ctx) {
      const { state, stand, obstacle, puffs } = refs
      state.coming?.kill()
      const next = ctx.rng.pick(OBSTACLES.filter(({ id }) => id !== state.last))
      state.last = next.id
      state.up = true
      gsap.killTweensOf([obstacle, ...puffs])
      stand.dataset.side = side
      stand.dataset.kind = next.id
      obstacle.innerHTML = next.art

      const still = calm()
      gsap.set(obstacle, { x: 0, yPercent: 0, rotation: 0, scale: still ? 1 : 0.62, opacity: 0 })
      const timeline = gsap
        .timeline()
        .call(() => ctx.sfx.play('whoosh'), [], 0)
        .set(puffs, { xPercent: 0, scale: 0.8, opacity: 0 }, 0)
        .to(puffs, { opacity: 0.92, duration: 0.22, stagger: 0.05 }, 0)
        .to(obstacle, { opacity: 1, duration: 0.4 }, 0.18)
      if (!still) {
        timeline
          .to(obstacle, { scale: 1, duration: 0.6, ease: 'back.out(1.5)' }, 0.18)
          .to(puffs, { xPercent: (/** @type {number} */ index) => (index - 1) * 75, scale: 1.1, duration: 0.7, ease: 'power1.in' }, 0.3)
      }
      timeline.to(puffs, { opacity: 0, duration: 0.4 }, 0.6)
      state.coming = timeline
      return timeline
    },

    /** The ship swings towards the tile and past whatever was in the way. */
    correct(refs, tile, ctx) {
      const turn = turnOf(refs, tile)
      const passes = refs.state.up
      return gsap
        .timeline()
        .add(pop(tile))
        .call(() => ctx.sfx.play(passes ? 'whoosh' : 'creak'), [], 0)
        .add(steer(refs, turn), 0)
        .add(leaveBehind(refs, turn), 0)
        .add(ctx.tilt.sway({ x: turn * 0.45, y: turn === 0 ? 0.2 : 0, duration: 0.72 }), 0)
        .add(hop(refs), 0)
        .add(flap(refs), 0)
    },

    /** Never a crash: a splash over the rail, and the parrot is wet and shakes it off. */
    wrong(refs, tile, ctx) {
      const turn = turnOf(refs, tile)
      const width = refs.scene.clientWidth
      const x = turn * width * 0.24
      const timeline = gsap
        .timeline()
        .add(wobble(tile))
        .call(() => ctx.sfx.play('splash'), [], 0.05)
        .set(refs.splash, { x, scaleX: 0.7, scaleY: 0.1, opacity: 1 }, 0)
        .to(refs.splash, { scaleX: 1, scaleY: 1, duration: 0.2, ease: 'power2.out' }, 0)
        .to(refs.splash, { scaleY: 0.1, opacity: 0, duration: 0.3, ease: 'power2.in' }, 0.24)
      if (!calm()) {
        timeline
          .add(spray(refs, x, Math.min(width * 0.3, refs.scene.clientHeight * 0.22)), 0)
          .to(refs.ship, { keyframes: { rotation: [0, 0.9, -0.7, 0.3, 0] }, duration: 0.75, ease: 'sine.inOut' }, 0)
          .to(refs.view, { keyframes: { rotation: [0, -1.5, 1.1, -0.5, 0] }, duration: 0.75, ease: 'sine.inOut' }, 0)
      }
      timeline
        // Wet: eyes shut, dripping...
        .to(refs.eye, { keyframes: { scaleY: [1, 0.12, 0.12, 1] }, svgOrigin: EYE, duration: 0.6, ease: 'none' }, 0.12)
        .to(refs.parrot, { scaleY: 0.86, duration: 0.12, ease: 'power2.out' }, 0.14)
        .to(refs.parrot, { scaleY: 1, duration: 0.2, ease: 'back.out(3)' }, 0.32)
        // ...and a good shake.
        .to(refs.parrot, { keyframes: { rotation: [0, -11, 11, -9, 9, -5, 0] }, duration: 0.45, ease: 'none' }, 0.34)
        .add(flap(refs, 2), 0.34)
      refs.drips.forEach((/** @type {HTMLElement} */ drip, /** @type {number} */ index) => {
        const angle = Math.PI * (1.08 + (index / (refs.drips.length - 1)) * 0.84)
        timeline
          .set(drip, { x: 0, y: 0, xPercent: 0, yPercent: 0, scale: 0.7, opacity: 1 }, 0.36)
          .to(
            drip,
            { xPercent: Math.cos(angle) * 380, yPercent: Math.sin(angle) * 230, scale: 1.1, duration: 0.36, ease: 'power2.out' },
            0.36,
          )
          .to(drip, { opacity: 0, duration: 0.14 }, 0.64)
      })
      return timeline
    },

    /**
     * One mark further on the map, and the island ahead a little bigger. The last answer of a leg
     * takes the ship past the landmark; the last of all, to the island.
     */
    progress(refs, { group, groups, step, steps, groupDone }, ctx) {
      const way = wayOf(group, groups, groupDone ? steps : step, steps)
      const still = calm()
      const timeline = gsap
        .timeline()
        .call(() => ctx.sfx.play('pop'))
        .add(sailTo(refs, way, 0.36), 0)
        .to(refs.boat, { keyframes: { rotation: [0, -13, 7, 0], yPercent: [0, -12, 0, 0] }, duration: 0.42, ease: 'sine.inOut' }, 0)
        .to(refs.island, { scale: isleAt(way), duration: 0.4, ease: 'power2.out' }, 0)
      // The sea rushes towards the ship for a moment.
      if (!still) timeline.to(refs.view, { keyframes: { scale: [1, 1.05, 1] }, duration: 0.42, ease: 'sine.inOut' }, 0)
      if (!groupDone) return timeline

      timeline
        .call(() => ctx.sfx.fanfare(), [], 0.25)
        .add(hop(refs, 26), 0.3)
        .add(hop(refs, 16), 0.72)
        .add(flap(refs, 4), 0.3)
        .to(refs.boat, { keyframes: { yPercent: [0, -34, 0, -14, 0] }, duration: 0.7, ease: 'power1.inOut' }, 0.42)

      const landmark = /** @type {HTMLElement | undefined} */ (refs.landmarks.children[group])
      if (!landmark) {
        return timeline
          .to(refs.goal, { keyframes: { scale: [1, 1.4, 1] }, duration: 0.5, ease: 'power1.inOut' }, 0.35)
          .to({}, { duration: 0.2 })
      }
      timeline
        .call(
          () => {
            landmark.dataset.passed = ''
            refs.passing.innerHTML = landmarkArt(group)
          },
          [],
          0.12,
        )
        // On the picture inside: the mark itself is placed by the stylesheet.
        .fromTo(
          landmark.firstElementChild,
          { scale: 1.6 },
          { scale: 1, duration: 0.45, ease: 'back.out(3)', immediateRender: false },
          0.36,
        )
        // The same landmark goes by out at sea, from the horizon to behind the ship.
        .set(refs.passing, { x: 0, y: 0, scale: still ? 1.4 : 0.5, opacity: 0 }, 0.12)
        .to(refs.passing, { opacity: 1, duration: 0.25 }, 0.14)
      if (!still) {
        timeline
          .to(
            refs.passing,
            {
              x: () => refs.scene.clientWidth * -0.16,
              y: () => refs.scene.clientHeight * 0.1,
              scale: 2.1,
              duration: 1.15,
              ease: 'power1.in',
            },
            0.14,
          )
          .add(ctx.tilt.sway({ x: -0.4, y: 0.1, duration: 1.2 }), 0.14)
      }
      return timeline.to(refs.passing, { opacity: 0, duration: 0.25 }, 1.08)
    },

    /** A mistake cost one step (only some mechanics do that): the boat drifts one mark back. */
    regress(refs, { group, groups, step, steps }, ctx) {
      const way = wayOf(group, groups, step, steps)
      return gsap
        .timeline()
        .call(() => ctx.sfx.play('skid'))
        .add(sailTo(refs, way, 0.36, 'back.out(1.6)'), 0)
        .to(refs.boat, { keyframes: { rotation: [0, 12, -6, 0] }, duration: 0.36, ease: 'sine.inOut' }, 0)
        .to(refs.island, { scale: isleAt(way), duration: 0.36, ease: 'power2.out' }, 0)
    },

    /** The parrot repeats what it has just heard: about a second of flapping and chatter. */
    echo(refs) {
      const beats = [0, 1, 0.15, 1, 0, 0, 1, 0.15, 1, 0]
      return gsap
        .timeline()
        .to(refs.jaw, { keyframes: { rotation: beats.map((open) => open * -26) }, svgOrigin: JAW, duration: 1.05, ease: 'none' }, 0)
        .to(refs.head, { keyframes: { rotation: beats.map((open) => open * 11 - 2 * (open > 0 ? 1 : 0)) }, svgOrigin: NECK, duration: 1.05, ease: 'none' }, 0)
        .add(flap(refs, 2), 0)
        .add(flap(refs, 2), 0.55)
    },

    /** The anchor goes down, the chest on the beach springs open, the parrot dances. */
    win(refs, ctx) {
      const still = calm()
      const timeline = gsap
        .timeline()
        .add(leaveBehind(refs, 0), 0)
        .add(sailTo(refs, 1, 0.2), 0)
        // Land is close: the island fills the horizon.
        .to(refs.island, { scale: 1.55, duration: 0.6, ease: 'power2.out' }, 0)
        .call(() => ctx.sfx.play('whoosh'), [], 0)
      if (still) timeline.to(refs.anchor, { opacity: 1, duration: 0.3 }, 0)
      else {
        const height = refs.scene.clientHeight
        timeline
          .set(refs.anchor, { y: -height * 0.3, rotation: -28, opacity: 1 }, 0)
          .to(refs.anchor, { y: 0, rotation: 10, duration: 0.42, ease: 'power2.in' }, 0)
          .to(refs.anchor, { y: height * 0.09, opacity: 0, duration: 0.2, ease: 'none' }, 0.42)
          .set(refs.anchorSplash, { scale: 0.2, opacity: 1 }, 0.4)
          .to(refs.anchorSplash, { scale: 1, duration: 0.2, ease: 'power2.out' }, 0.4)
          .to(refs.anchorSplash, { scaleY: 0.1, opacity: 0, duration: 0.3, ease: 'power2.in' }, 0.62)
          .call(() => ctx.sfx.play('splash'), [], 0.4)
      }
      timeline
        .set(refs.chestGold, { scaleY: 0.1 }, 0)
        .set(refs.chest, { opacity: 1 }, 0.45)
        .fromTo(refs.chest, { scale: 0 }, { scale: 1, duration: 0.4, ease: 'back.out(2)', immediateRender: false }, 0.45)
        .call(
          () => {
            ctx.sfx.play('creak')
            ctx.sfx.play('sparkle')
          },
          [],
          0.9,
        )
        // Seen from the front, a lid that opens gets shorter as it swings back.
        .to(refs.chestLid, { yPercent: -34, scaleY: 0.62, duration: 0.35, ease: 'back.out(2.2)' }, 0.9)
        .to(refs.chestGold, { scaleY: 1, duration: 0.35, ease: 'back.out(2.5)' }, 0.92)
        .add(hop(refs, 34), 0.5)
        .add(hop(refs, 22), 0.95)
        .add(hop(refs, 34), 1.4)
        .add(flap(refs, 6), 0.5)
        .to(refs.parrot, { keyframes: { rotation: [0, -13, 13, -13, 13, 0] }, duration: 1.3, ease: 'sine.inOut' }, 0.5)
      if (still) return timeline

      refs.loot.forEach((/** @type {HTMLElement} */ thing, /** @type {number} */ index) => {
        const aside = (index / (refs.loot.length - 1) - 0.5) * 2
        const at = 0.96 + (index % 3) * 0.07
        timeline
          .set(thing, { xPercent: 0, yPercent: 0, scale: 0.4, opacity: 1 }, at)
          .to(thing, { xPercent: aside * 420, rotation: aside * 200, duration: 0.8, ease: 'none' }, at)
          .to(thing, { yPercent: -300 - ((index * 7) % 4) * 60, scale: 1, duration: 0.38, ease: 'power2.out' }, at)
          .to(thing, { yPercent: 40, duration: 0.42, ease: 'power2.in' }, at + 0.38)
          .to(thing, { opacity: 0, duration: 0.15 }, at + 0.68)
      })
      return timeline.add(ctx.tilt.sway({ x: -0.5, y: 0.25, duration: 1.4 }), 0.4)
    },
  },
}
