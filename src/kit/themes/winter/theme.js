import sledIcon from '~icons/fluent-emoji-flat/sled'
import giftIcon from '~icons/fluent-emoji-flat/wrapped-gift'
import { gsap, pop, wobble } from '../../anim.js'
import { buildScene, cover, setGauge, setGifts, setPile, setRival, showGear } from './scene.js'
import './theme.css'

/*
 * Places along the track, in percent of the scene's width, so a wider scene gives the race more
 * road. Our sled starts at the left edge and ends ahead; the rival starts far ahead, at the right
 * edge, comes closer with every gear and is passed in the middle of the stage.
 */
const HERO_START = 20
const HERO_AHEAD = 58
const RIVAL_START = 80
const RIVAL_BEHIND = 12
/** Past the finish gate, which stands at 72, and still whole inside a narrow scene. */
const HERO_FINISH = 84
/** Where the rival rolls up to after our finish: second, and not in front of the presents under the tree. */
const RIVAL_SECOND = 24
/** The part of the stage at which our sled goes past the rival. */
const PASS = 0.5
/**
 * The two sleds never come to rest closer than this: one over the other, nobody can tell whose is
 * whose. Two thirds of a sled in the narrowest scene, so each driver's cap and ears stay whole.
 */
const APART = 22

/** @param {number} p how much of the stage is done, 0 to 1 */
const heroAt = (p) => HERO_START + (HERO_AHEAD - HERO_START) * p
/**
 * The rival is caught up with, then passed in one go, then left behind: it is either clearly
 * ahead of our sled or clearly behind it, and the tap that changes that is the overtaking.
 * @param {number} p
 */
function rivalAt(p) {
  if (p < PASS) return RIVAL_START + (heroAt(PASS) + APART - RIVAL_START) * (p / PASS)
  const from = heroAt(PASS) - APART
  return from + (RIVAL_BEHIND - from) * ((p - PASS) / (1 - PASS))
}

/** Asked for less motion: the scenery stays put, and the gauge and the sleds alone tell the story. */
const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * The scenery rushes past, then stands still again. The strips are three scenes wide and made of
 * three equal parts, so only the remainder of the way is ever shown.
 *
 * @param {import('../../types.js').SceneRefs} refs
 * @param {number} distance in percent of the scene's width
 * @param {number} duration
 * @param {string} [ease]
 */
function rush(refs, distance, duration, ease = 'power3.out') {
  const state = refs.state
  const run = { at: state.travel }
  state.travel += distance
  return gsap.to(run, {
    at: state.travel,
    duration,
    ease,
    onUpdate() {
      // A strip is 300% of the scene, so the scene's percent is a third of the strip's.
      refs.moveNear(-(run.at % 100) / 3)
      // The far trees pass more slowly: they are farther away.
      refs.moveFar(-((run.at * 0.16) % 100) / 3)
    },
  })
}

/**
 * A puff out of the exhaust pipe.
 * @param {HTMLElement} puff
 * @param {number} [size]
 */
function exhaust(puff, size = 1) {
  return gsap.fromTo(
    puff,
    { xPercent: 0, yPercent: 0, scale: 0.3, opacity: 0.95 },
    {
      xPercent: -110 * size,
      yPercent: -45,
      scale: 0.9 + 0.5 * size,
      opacity: 0,
      duration: 0.45,
      ease: 'power1.out',
      // Not rendered ahead of its turn when it sits later in a timeline.
      immediateRender: false,
    },
  )
}

/**
 * A snowy valley on New Year's night: elves race motor-sleds to the big tree to deliver presents.
 * Every stage is one race against one rival elf: each right answer is one gear up, the sled
 * surges and gains on the rival, and the last answer takes it across the finish first. A present
 * then lands under the big tree and its place in the row at the top fills in; when every present
 * is there the tree lights up.
 *
 * Nothing moves by itself but a gentle bob and sparse snow. The rival only ever moves in answer
 * to a tap and never finishes first: there is no time pressure and no way to lose.
 *
 * @type {import('../../types.js').Theme}
 */
export default {
  id: 'winter',
  cover,
  countable: { icon: giftIcon, collector: sledIcon },
  phrases: {
    intro: { uk: 'Перегони ельфів починаються!', en: 'The elf race is on!', cs: 'Závod elfů začíná!' },
    groupDone: {
      uk: 'Фініш! Подарунок під ялинкою!',
      en: 'Finish! A present is under the tree!',
      cs: 'Cíl! Dárek je pod stromečkem!',
    },
    win: {
      uk: 'Усі подарунки під ялинкою. З Новим роком!',
      en: 'All the presents are under the tree. Happy New Year!',
      cs: 'Všechny dárky jsou pod stromečkem. Šťastný nový rok!',
    },
  },

  build(scene) {
    const refs = buildScene(scene)
    return {
      ...refs,
      // Called on every frame of a burst.
      moveNear: gsap.quickSetter(refs.near, 'xPercent'),
      moveFar: gsap.quickSetter(refs.far, 'xPercent'),
    }
  },

  timelines: {
    /** A new race: an empty gauge, our sled at the start, a new rival a little ahead. */
    enter(refs, { group, groups, steps }, ctx) {
      if (group === 0) {
        setGifts(refs.gifts, groups)
        setPile(refs.pile, groups)
      }
      setGauge(refs.pips, steps)
      showGear(refs.dial, '')
      setRival(refs.rival, refs.rivalElf, group)
      refs.state.glyphs = []

      return gsap
        .timeline()
        .set(refs.finish, { opacity: 0 })
        .set(refs.hero, { xPercent: HERO_START, opacity: 1 })
        .set(refs.rival, { xPercent: RIVAL_START, opacity: 1 })
        .set(refs.heroSprite, { yPercent: 0, rotation: 0 })
        .fromTo(refs.rivalSprite, { xPercent: 440 }, { xPercent: 0, duration: 0.5, ease: 'power3.out' }, 0)
        .fromTo(refs.heroSprite, { xPercent: -440 }, { xPercent: 0, duration: 0.5, ease: 'back.out(1.3)' }, 0.06)
        .fromTo(refs.dash, { opacity: 0 }, { opacity: 1, duration: 0.3 }, 0)
        .call(() => ctx.sfx.play('whoosh'), [], 0)
    },

    /** The sled hops and the engine coughs a puff. */
    correct(refs, tile) {
      return gsap
        .timeline()
        .add(pop(tile))
        .to(refs.heroSprite, { yPercent: -16, duration: 0.15, ease: 'power2.out' }, 0)
        .to(refs.heroSprite, { yPercent: 0, duration: 0.3, ease: 'bounce.out' }, 0.15)
        .add(exhaust(refs.heroPuff), 0)
    },

    /** A little skid, and the elf sneezes snow: funny, never a telling-off. */
    wrong(refs, tile) {
      return gsap
        .timeline()
        .add(wobble(tile))
        .to(
          refs.heroSprite,
          {
            keyframes: { rotation: [0, -7, 5, -3, 0], xPercent: [0, -7, 4, -2, 0] },
            duration: 0.5,
            ease: 'power1.inOut',
          },
          0,
        )
        .to(refs.heroElf, { keyframes: { yPercent: [0, -9, 6, 0] }, duration: 0.32, ease: 'power1.inOut' }, 0.06)
        .set(refs.heroSneeze, { xPercent: 0, yPercent: 0, scale: 0.2, opacity: 1 }, 0.14)
        .to(refs.heroSneeze, { xPercent: 70, yPercent: -22, scale: 1.15, duration: 0.42, ease: 'power2.out' }, 0.14)
        .to(refs.heroSneeze, { opacity: 0, duration: 0.18 }, 0.38)
    },

    /**
     * One gear up: the next stop on the road fills in, the display shows the gear, and the valley
     * rushes past for a moment, farther and faster the higher the gear. The last gear of the stage
     * is the finish.
     */
    progress(refs, { group, groups, step, steps, glyph, groupDone }, ctx) {
      const state = refs.state
      const p = steps > 0 ? Math.min(1, step / steps) : 1
      const pip = /** @type {HTMLElement | undefined} */ (refs.pips.children[step - 1])
      const still = calm()
      // Kept so that a step back can show the gear before.
      state.glyphs[step - 1] = glyph ?? ''
      state.glyphs.length = step

      const timeline = gsap
        .timeline()
        .call(() => {
          if (pip) pip.dataset.lit = ''
          showGear(refs.dial, glyph ?? '')
          ctx.sfx.play('pop')
        })
        .fromTo(refs.dial, { scale: 1.3 }, { scale: 1, duration: 0.3, ease: 'back.out(3)' }, 0)
      // Cleared when done, so that every stop is drawn alike again.
      if (pip) {
        timeline.fromTo(
          pip,
          { scale: 1.8 },
          { scale: 1, duration: 0.3, ease: 'back.out(3)', clearProps: 'transform' },
          0,
        )
      }

      if (!groupDone) {
        // He is waiting to tap again: never longer than 0.6 s.
        const duration = 0.34 + 0.22 * p
        if (!still) {
          timeline
            .add(rush(refs, 30 + 110 * p, duration), 0)
            .fromTo(
              refs.heroStreaks,
              { opacity: 0.25 + 0.7 * p, scaleX: 0.4 },
              { opacity: 0, scaleX: 1 + p, duration, ease: 'power1.out' },
              0,
            )
        }
        return timeline
          .to(refs.hero, { xPercent: heroAt(p), duration, ease: 'back.out(1.7)' }, 0)
          .to(refs.rival, { xPercent: rivalAt(p), duration, ease: 'power2.out' }, 0)
          .to(refs.heroSprite, { keyframes: { rotation: [0, -5, 0] }, duration, ease: 'power1.out' }, 0)
          // The surge throws the driver back, cap and all, more the higher the gear.
          .fromTo(refs.heroElf, { rotation: -8 - 8 * p }, { rotation: 0, duration, ease: 'back.out(2.5)' }, 0)
          .add(exhaust(refs.heroPuff, 1 + p), 0)
      }

      // The finish gate rides in with the scenery, and our sled goes through it first.
      if (still) {
        timeline.set(refs.finish, { xPercent: 0 }, 0).to(refs.finish, { opacity: 1, duration: 0.3 }, 0)
      } else {
        timeline
          .add(rush(refs, 120, 0.6, 'power2.out'), 0)
          .set(refs.finish, { opacity: 1 }, 0)
          .fromTo(refs.finish, { xPercent: 120 }, { xPercent: 0, duration: 0.6, ease: 'power2.out' }, 0)
          .fromTo(refs.heroStreaks, { opacity: 0.95, scaleX: 0.4 }, { opacity: 0, scaleX: 2, duration: 0.7 }, 0)
      }
      timeline
        // The road on the gauge is at its end.
        .fromTo(
          refs.dashFlag,
          { scale: 1.5, rotation: -14 },
          { scale: 1, rotation: 0, duration: 0.45, ease: 'back.out(3)' },
          0.1,
        )
        .to(refs.rival, { xPercent: RIVAL_BEHIND, duration: 0.6, ease: 'power2.out' }, 0)
        .to(refs.hero, { xPercent: HERO_FINISH, duration: 0.55, ease: 'power2.inOut' }, 0.2)
        // The camera swings after the sled as it goes through the gate.
        .add(ctx.tilt.sway({ x: -0.5, y: -0.15, duration: 1.1 }), 0)
        .add(exhaust(refs.heroPuff, 2), 0.2)
        .call(
          () => {
            ctx.sfx.play('jingle')
            ctx.sfx.fanfare()
          },
          [],
          0.62,
        )
        .to(refs.heroSprite, { keyframes: { yPercent: [0, -30, 0, -14, 0] }, duration: 0.6 }, 0.75)
        // The rival arrives when the race is already won.
        .to(refs.rival, { xPercent: RIVAL_SECOND, duration: 0.8, ease: 'power1.out' }, 0.8)

      // The present is carried under the big tree, and its place in the row at the top fills in.
      const slot = /** @type {HTMLElement | undefined} */ (refs.gifts.children[group])
      const place = /** @type {HTMLElement | undefined} */ (refs.pile.children[group])
      if (place) {
        /** From where the present is to its place under the tree, measured when the flight begins. */
        const flight = () => {
          const from = refs.flyingGift.getBoundingClientRect()
          const to = place.getBoundingClientRect()
          return {
            x: to.left + to.width / 2 - (from.left + from.width / 2),
            y: to.top + to.height / 2 - (from.top + from.height / 2),
            scale: to.width / from.width,
          }
        }
        timeline
          .fromTo(
            refs.flyingGift,
            { x: 0, y: 0, scale: 0.2, opacity: 1 },
            { scale: 1, duration: 0.25, ease: 'back.out(2.5)', immediateRender: false },
            0.9,
          )
          .to(refs.flyingGift, {
            x: () => flight().x,
            y: () => flight().y,
            scale: () => flight().scale,
            duration: 0.55,
            ease: 'power2.inOut',
          })
          .call(() => {
            if (slot) slot.dataset.lit = ''
            gsap.set(refs.flyingGift, { opacity: 0 })
            gsap.set(place, { opacity: 1 })
            ctx.sfx.play('sparkle')
          })
          // It lands with a little squash.
          .fromTo(
            place,
            { scaleX: 1.3, scaleY: 0.7 },
            { scaleX: 1, scaleY: 1, duration: 0.35, ease: 'back.out(3)', immediateRender: false },
          )
        if (slot) {
          timeline.fromTo(
            slot,
            { scale: 1.5 },
            { scale: 1, duration: 0.35, ease: 'back.out(3)', immediateRender: false },
            '<',
          )
        }
      }

      // After the last race the sleds stay by the gate for the celebration.
      if (group >= groups - 1) return timeline.to({}, { duration: 0.2 })
      // Otherwise the track is cleared for the next race.
      return timeline
        .to(refs.hero, { xPercent: 150, duration: 0.4, ease: 'power2.in' }, '+=0.15')
        .to([refs.rival, refs.finish], { opacity: 0, duration: 0.3 }, '<')
    },

    /** One gear back: the last stop empties, the display shows the gear before, the rival comes closer. */
    regress(refs, { step, steps }, ctx) {
      const state = refs.state
      const p = steps > 0 ? Math.min(1, step / steps) : 0
      const pip = /** @type {HTMLElement | undefined} */ (refs.pips.children[step])
      state.glyphs.length = Math.min(state.glyphs.length, step)

      const timeline = gsap
        .timeline()
        .call(() => {
          if (pip) delete pip.dataset.lit
          showGear(refs.dial, state.glyphs[step - 1] ?? '')
          ctx.sfx.play('skid')
        })
        .fromTo(refs.dial, { scale: 0.8 }, { scale: 1, duration: 0.25, ease: 'power2.out' }, 0)
        .to(refs.hero, { xPercent: heroAt(p), duration: 0.35, ease: 'power2.out' }, 0)
        .to(refs.rival, { xPercent: rivalAt(p), duration: 0.35, ease: 'power2.out' }, 0)
        .to(refs.heroSprite, { keyframes: { rotation: [0, 5, -3, 0] }, duration: 0.35, ease: 'power1.inOut' }, 0)
      if (pip) {
        timeline.fromTo(
          pip,
          { scale: 0.5 },
          { scale: 1, duration: 0.25, ease: 'power2.out', clearProps: 'transform' },
          0,
        )
      }
      return timeline
    },

    /** The tree lights up over its presents, fireworks go off, the elf jumps and the presents dance. */
    win(refs, ctx) {
      const timeline = gsap
        .timeline()
        .call(() => ctx.sfx.play('jingle'))
        .to(refs.treeDark, { opacity: 0, duration: 0.4 }, 0)
        .fromTo(
          refs.treeLights,
          { scale: 0, opacity: 1 },
          { scale: 1, duration: 0.3, stagger: 0.07, ease: 'back.out(4)' },
          0.15,
        )
        .to(refs.treeLights, { keyframes: { scale: [1, 1.5, 1] }, duration: 0.5, stagger: 0.07 }, 0.8)
        .to(refs.bigTree, { keyframes: { scale: [1, 1.14, 1] }, duration: 0.5, ease: 'power1.inOut' }, 0.1)
        .fromTo(
          refs.treeStar,
          { scale: 0, rotation: -90, opacity: 1 },
          { scale: 1, rotation: 0, duration: 0.5, ease: 'back.out(3)', immediateRender: false },
          0.2,
        )
        .to(refs.heroSprite, { keyframes: { yPercent: [0, -40, 0, -24, 0] }, duration: 0.9 }, 0)
        .to(
          [...refs.gifts.children],
          {
            keyframes: { scale: [1, 1.4, 1], rotation: [0, -16, 16, 0] },
            duration: 0.6,
            stagger: 0.1,
            ease: 'power1.inOut',
          },
          0.2,
        )
        .to(
          [...refs.pile.children],
          { keyframes: { yPercent: [0, -30, 0, -12, 0] }, duration: 0.6, stagger: 0.1, ease: 'power1.inOut' },
          0.35,
        )

      refs.fireworks.forEach((/** @type {HTMLElement} */ burst, /** @type {number} */ i) => {
        const at = 0.35 + i * 0.25
        timeline
          .fromTo(
            burst,
            { scale: 0.2, opacity: 1 },
            { scale: 1, duration: 0.45, ease: 'power2.out', immediateRender: false },
            at,
          )
          .to(burst, { opacity: 0, duration: 0.3 }, at + 0.4)
          .call(() => ctx.sfx.play(i === 0 ? 'sparkle' : 'pop'), [], at)
      })
      return timeline
    },
  },
}
