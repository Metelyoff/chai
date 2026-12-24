import { gsap, pop, wobble } from '../../anim.js'
import { buildScene, cover, FIREFLY, JAR, setFlies, setSigns } from './scene.js'
import './theme.css'

/**
 * Where the telescope looks, stage after stage, in degrees from level: every new stage it turns
 * to another part of the sky.
 */
const AIMS = [-42, -62, -30, -52]
/** Points of the drawings (see scene.js) that things turn about: the joint of the tripod, the owlet's neck, eyes and shoulders. */
const JOINT = '40 46'
const NECK = '40 46'
const EYES = '42.5 27.5'
const SHOULDERS = ['19 52', '61 52']

/** Asked for less motion: nothing flies across the sky, and the lights alone tell the story. */
const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * The owlet flaps its wings.
 * @param {import('../../types.js').SceneRefs} refs
 * @param {number} [times]
 */
function flap(refs, times = 1) {
  const beats = Array.from({ length: times * 2 + 1 }, (_, index) => index % 2)
  const duration = 0.26 * times
  return gsap
    .timeline()
    .to(refs.wingLeft, { keyframes: { rotation: beats.map((up) => up * 42) }, svgOrigin: SHOULDERS[0], duration }, 0)
    .to(refs.wingRight, { keyframes: { rotation: beats.map((up) => up * -42) }, svgOrigin: SHOULDERS[1], duration }, 0)
}

/**
 * A shooting star crosses the sky. `from` and `to` are parts of the scene's width and of the height
 * of its sky, measured now: the scene may have been turned since it was built.
 *
 * @param {import('../../types.js').SceneRefs} refs
 * @param {HTMLElement} comet
 * @param {[number, number]} from
 * @param {[number, number]} to
 * @param {number} duration
 */
function streak(refs, comet, from, to, duration) {
  const width = refs.scene.clientWidth
  const sky = refs.scene.clientHeight - refs.cast.offsetHeight
  const [x0, y0, x1, y1] = [from[0] * width, from[1] * sky, to[0] * width, to[1] * sky]
  // It is drawn flying to the left, so its tail lies along the way it came.
  const rotation = (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI - 180
  return (
    gsap
      .timeline()
      // Not rendered ahead of its turn: it would hang in the sky before its moment.
      .fromTo(
        comet,
        { x: x0, y: y0, rotation, opacity: 1 },
        { x: x1, y: y1, duration, ease: 'power1.in', immediateRender: false },
      )
      .set(comet, { opacity: 0 })
  )
}

/**
 * A meadow at dusk in midsummer, and an owlet with a telescope who watches the stars. Every stage
 * is a constellation to light: each right answer wakes one firefly in the grass, and with the last
 * one a shooting star crosses the sky, the fireflies rise together and a new constellation shines
 * in the row at the top. When all are lit, the stars fall in a shower and the meadow glows.
 *
 * The sky itself stays calm, because a board may lie over it: the story is told in the band of
 * ground and between the two round buttons. The picture has depth: it leans with the device, and
 * the big moments turn the camera for a second.
 *
 * @type {import('../../types.js').Theme}
 */
export default {
  id: 'night',
  cover,
  // What the `count` mechanic puts on the board to be counted, and where counted things go.
  countable: { icon: FIREFLY, collector: JAR },
  // The scene can be the whole screen, with the board of an `overlay` mechanic laid over its sky.
  backdrop: true,
  // Settled with the user and due to be recorded: do not reword.
  phrases: {
    intro: { uk: "Запалімо сузір'я!", en: "Let's light up the constellations!", cs: 'Rozsviťme souhvězdí!' },
    groupDone: { uk: "Сузір'я засяяло!", en: 'The constellation is shining!', cs: 'Souhvězdí se rozzářilo!' },
    win: { uk: 'Усе небо сяє!', en: 'The whole sky is shining!', cs: 'Celé nebe září!' },
  },

  build(scene) {
    const refs = buildScene(scene)
    gsap.set(refs.tube, { rotation: AIMS[0], svgOrigin: JOINT })
    // A shooting star turns about its head, which is where it is placed.
    gsap.set(refs.comets, { transformOrigin: '16.67% 50%' })
    return refs
  },

  // Timelines move only transforms and opacity, and stay short: the child is waiting to go on.
  timelines: {
    /** A new stage: its fireflies settle in the grass, asleep, and the telescope turns to a new part of the sky. */
    enter(refs, { group, groups, steps }, ctx) {
      if (group === 0) setSigns(refs, groups)
      setFlies(refs, steps)
      const aim = AIMS[group % AIMS.length]
      return (
        gsap
          .timeline()
          // Back from where the last stage's swarm flew to.
          .set(refs.flies, { x: 0, y: 0, scale: 1 })
          .fromTo(refs.flies, { opacity: 0, yPercent: 35 }, { opacity: 1, yPercent: 0, duration: 0.45, ease: 'power2.out' }, 0)
          .to(refs.tube, { rotation: aim, svgOrigin: JOINT, duration: 0.5, ease: 'back.out(1.8)' }, 0)
          .call(() => ctx.sfx.play('creak'), [], 0)
          .to(refs.owl, { keyframes: { yPercent: [0, -9, 0] }, duration: 0.32, ease: 'power1.inOut' }, 0.12)
          // The camera looks the way the telescope does.
          .add(ctx.tilt.sway({ x: aim < -45 ? -0.3 : 0.3, y: -0.12, duration: 0.55 }), 0)
      )
    },

    /** The owlet hops and flaps once. */
    correct(refs, tile) {
      return gsap
        .timeline()
        .add(pop(tile))
        .to(refs.owl, { yPercent: -13, duration: 0.15, ease: 'power2.out' }, 0)
        .to(refs.owl, { yPercent: 0, duration: 0.3, ease: 'bounce.out' }, 0.15)
        .add(flap(refs), 0)
    },

    /** The owlet tilts its head and blinks, the telescope dips: puzzled, never cross. */
    wrong(refs, tile) {
      return gsap
        .timeline()
        .add(wobble(tile))
        .to(refs.head, { keyframes: { rotation: [0, -17, -17, 7, 0] }, svgOrigin: NECK, duration: 0.6, ease: 'power1.inOut' }, 0)
        .to(refs.eyes, { keyframes: { scaleY: [1, 0.1, 1, 0.1, 1] }, svgOrigin: EYES, duration: 0.45, ease: 'none' }, 0.08)
        .to(refs.tube, { rotation: '+=15', svgOrigin: JOINT, duration: 0.18, ease: 'power2.out' }, 0)
        .to(refs.tube, { rotation: '-=15', svgOrigin: JOINT, duration: 0.3, ease: 'back.out(2.5)' }, 0.24)
    },

    /**
     * One more firefly wakes. The last one of the stage is the big moment: a shooting star crosses
     * the sky, the fireflies rise as one swarm to the row at the top, and a new constellation shines there.
     */
    progress(refs, { group, step, groupDone }, ctx) {
      const fly = /** @type {HTMLElement | undefined} */ (refs.flies.children[step - 1])
      const timeline = gsap.timeline()
      if (fly) {
        timeline
          .call(() => {
            fly.dataset.lit = ''
            ctx.sfx.play('pop')
          })
          // Cleared when done, so that every firefly is drawn alike again.
          .fromTo(fly, { scale: 1.9 }, { scale: 1, duration: 0.3, ease: 'back.out(3)', clearProps: 'transform' }, 0)
      }
      if (!groupDone) return timeline

      const still = calm()
      const sign = /** @type {HTMLElement | undefined} */ (refs.signs.children[group])
      timeline
        .call(
          () => {
            ctx.sfx.play('whoosh')
            ctx.sfx.fanfare()
          },
          [],
          0.2,
        )
        .to(refs.owl, { keyframes: { yPercent: [0, -30, 0, -16, 0] }, duration: 0.8, ease: 'power1.inOut' }, 0.2)
        .add(flap(refs, 2), 0.2)
        .to(refs.tube, { rotation: '-=20', svgOrigin: JOINT, duration: 0.3, ease: 'back.out(2)' }, 0.2)
      if (!still) {
        timeline
          .add(streak(refs, refs.comets[0], [1.12, 0.05], [-0.22, 0.66], 0.8), 0.2)
          // The camera follows the star across and comes back.
          .add(ctx.tilt.sway({ x: -0.7, y: 0.25, duration: 1.3 }), 0.2)
      }

      if (sign) {
        /** From the swarm to its place in the row, measured when the flight begins. */
        const flight = () => {
          const from = refs.flies.getBoundingClientRect()
          const to = sign.getBoundingClientRect()
          return {
            x: to.left + to.width / 2 - (from.left + from.width / 2),
            y: to.top + to.height / 2 - (from.top + from.height / 2),
          }
        }
        if (still) timeline.to(refs.flies, { opacity: 0, duration: 0.4 }, 0.5)
        else {
          timeline
            .to(
              refs.flies,
              { x: () => flight().x, y: () => flight().y, scale: 0.22, duration: 0.65, ease: 'power2.in' },
              0.5,
            )
            .to(refs.flies, { opacity: 0, duration: 0.2 }, 0.95)
        }
        // At a moment of its own: the camera may still be on its way back, or not turn at all.
        const arrives = still ? 0.9 : 1.15
        timeline
          .call(
            () => {
              sign.dataset.lit = ''
              ctx.sfx.play('sparkle')
            },
            [],
            arrives,
          )
          .fromTo(
            sign,
            { scale: 1.9 },
            { scale: 1, duration: 0.45, ease: 'back.out(3)', immediateRender: false },
            arrives,
          )
      }
      return timeline.to({}, { duration: 0.2 })
    },

    /** A mistake cost one step (only some mechanics do that): the last firefly falls asleep again. */
    regress(refs, { step }, ctx) {
      const fly = /** @type {HTMLElement | undefined} */ (refs.flies.children[step])
      const timeline = gsap.timeline()
      if (!fly) return timeline
      return timeline
        .to(fly, { scale: 0.4, duration: 0.12, ease: 'power2.in' })
        .call(() => {
          delete fly.dataset.lit
          ctx.sfx.play('pop')
        })
        .to(fly, { scale: 1, duration: 0.18, ease: 'power2.out', clearProps: 'transform' })
    },

    /** Stars fall in a shower, the constellations dance, and every firefly of the meadow is alight. */
    win(refs, ctx) {
      const flies = /** @type {HTMLElement[]} */ ([...refs.flies.children])
      const timeline = gsap
        .timeline()
        .call(() => ctx.sfx.play('sparkle'))
        .to(
          [...refs.signs.children],
          {
            keyframes: { scale: [1, 1.45, 1], rotation: [0, -14, 14, 0] },
            duration: 0.6,
            stagger: 0.1,
            ease: 'power1.inOut',
          },
          0,
        )
        .to(refs.owl, { keyframes: { yPercent: [0, -36, 0, -20, 0] }, duration: 0.9, ease: 'power1.inOut' }, 0)
        .add(flap(refs, 3), 0)
        .to(refs.moonDisc, { keyframes: { scale: [1, 1.12, 1] }, svgOrigin: '50 50', duration: 0.7, ease: 'power1.inOut' }, 0.1)
        // The swarm comes back to the grass, every one of them awake.
        .call(() => flies.forEach((fly) => (fly.dataset.lit = '')), [], 0.25)
        .set(refs.flies, { x: 0, y: 0, scale: 1 }, 0.25)
        .fromTo(
          refs.flies,
          { opacity: 0, yPercent: 40 },
          { opacity: 1, yPercent: 0, duration: 0.5, ease: 'back.out(1.6)', immediateRender: false },
          0.25,
        )
      if (calm()) return timeline

      /** @type {[[number, number], [number, number]][]} */
      const ways = [
        [
          [1.1, 0.02],
          [-0.2, 0.5],
        ],
        [
          [0.78, -0.12],
          [-0.2, 0.3],
        ],
        [
          [1.12, 0.3],
          [0.1, 0.78],
        ],
      ]
      ways.forEach(([from, to], index) => {
        const at = 0.1 + index * 0.28
        timeline.add(streak(refs, refs.comets[index], from, to, 0.7), at).call(() => ctx.sfx.play('whoosh'), [], at)
      })
      return timeline.add(ctx.tilt.sway({ x: -0.8, y: 0.3, duration: 1.6 }), 0.1)
    },
  },
}
