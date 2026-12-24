import bananaIcon from '~icons/fluent-emoji-flat/banana'
import basketIcon from '~icons/fluent-emoji-flat/basket'
import { gsap, pop, wobble } from '../../anim.js'
import { buildScene, cover, setMarks, setMeal } from './scene.js'
import './theme.css'

/**
 * A clearing in the jungle and a hungry little monkey.
 * Every stage is one meal: each right answer puts a banana in front of the monkey,
 * and when the meal is complete the monkey eats it and a flower opens.
 *
 * @type {import('../../types.js').Theme}
 */
export default {
  id: 'jungle',
  cover,
  countable: { icon: bananaIcon, collector: basketIcon },
  phrases: {
    intro: { uk: 'Нагодуй мавпочку!', en: 'Feed the little monkey!', cs: 'Nakrm opičku!' },
    groupDone: { uk: 'Мавпочка наїлась!', en: 'The monkey is full!', cs: 'Opička se najedla!' },
    win: { uk: 'Мавпочка каже дякую!', en: 'The monkey says thank you!', cs: 'Opička říká děkuju!' },
  },

  build(scene) {
    return buildScene(scene)
  },

  timelines: {
    /** A new meal: empty places for the bananas. The monkey drops in from the trees once. */
    enter(refs, { group, groups, steps }, ctx) {
      if (group === 0) setMarks(refs.flowers, groups, refs.flowerIcon)
      setMeal(refs.snacks, steps, refs.bananaIcon)
      const timeline = gsap.timeline()
      if (group === 0) {
        return timeline
          .fromTo(
            refs.monkey,
            { yPercent: -220, opacity: 0 },
            { yPercent: 0, opacity: 1, duration: 0.6, ease: 'bounce.out' },
          )
          .call(() => ctx.sfx.play('thud'), [], 0.28)
      }
      return timeline.fromTo(refs.snacks, { opacity: 0 }, { opacity: 1, duration: 0.3 })
    },

    correct(refs, tile) {
      return gsap
        .timeline()
        .add(pop(tile))
        .to(refs.monkey, { y: '-20%', duration: 0.16, ease: 'power2.out' }, 0)
        .to(refs.monkey, { y: 0, duration: 0.3, ease: 'bounce.out' }, 0.16)
    },

    wrong(refs, tile) {
      return gsap
        .timeline()
        .add(wobble(tile))
        .to(refs.monkey, { keyframes: { rotation: [0, -10, 8, -5, 0] }, duration: 0.5, ease: 'power1.inOut' }, 0)
    },

    /** One more banana on the ground; a full meal gets eaten. */
    progress(refs, { group, step, groupDone }, ctx) {
      const snack = /** @type {HTMLElement | undefined} */ (refs.snacks.children[step - 1])
      const timeline = gsap.timeline()
      if (snack) {
        timeline
          .call(() => {
            snack.dataset.lit = ''
            ctx.sfx.play('pop')
          })
          .fromTo(snack, { scale: 0.3, rotation: -40 }, { scale: 1, rotation: 0, duration: 0.35, ease: 'back.out(3)' })
      }
      if (!groupDone) return timeline

      const flower = /** @type {HTMLElement | undefined} */ (refs.flowers.children[group])
      const meal = /** @type {HTMLElement[]} */ ([...refs.snacks.children])
      // One after the other, but a long meal is gone as fast as a meal of ten: he is waiting.
      const apart = Math.min(0.05, 0.5 / meal.length)
      timeline
        .call(() => ctx.sfx.fanfare())
        // Where the monkey is can only be measured now, with the scene on screen.
        .call(() => {
          const to = refs.monkey.getBoundingClientRect()
          meal.forEach((banana, i) => {
            const from = banana.getBoundingClientRect()
            gsap.to(banana, {
              x: to.left + to.width / 2 - (from.left + from.width / 2),
              y: to.top + to.height * 0.45 - (from.top + from.height / 2),
              scale: 0.3,
              opacity: 0,
              duration: 0.4,
              delay: i * apart,
              ease: 'power2.in',
            })
          })
        })
        .to({}, { duration: 0.4 + meal.length * apart })
        .to(refs.monkey, { y: '-45%', rotation: -360, duration: 0.55, ease: 'power2.out' })
        .to(refs.monkey, { y: 0, duration: 0.3, ease: 'bounce.out' })
        .set(refs.monkey, { rotation: 0 })
      if (flower) {
        timeline
          .call(() => {
            flower.dataset.lit = ''
            ctx.sfx.play('sparkle')
          })
          // Not rendered ahead of its turn: a `fromTo` deep in a timeline would jump to its start at once.
          .fromTo(
            flower,
            { scale: 1.7, rotation: -30 },
            { scale: 1, rotation: 0, duration: 0.4, ease: 'back.out(3)', immediateRender: false },
          )
      }
      return timeline.to({}, { duration: 0.2 })
    },

    /** The last banana is gone again: only its place is left. */
    regress(refs, { step }, ctx) {
      const snack = /** @type {HTMLElement | undefined} */ (refs.snacks.children[step])
      const timeline = gsap.timeline()
      if (!snack) return timeline
      return (
        timeline
          .to(snack, { scale: 0.3, duration: 0.12, ease: 'power2.in' })
          .call(() => {
            delete snack.dataset.lit
            ctx.sfx.play('pop')
          })
          // The size of an empty place: GSAP has switched off the CSS `scale` that gave it.
          .to(snack, { scale: 0.8, duration: 0.16, ease: 'power2.out' })
      )
    },

    win(refs, ctx) {
      return gsap
        .timeline()
        .call(() => ctx.sfx.play('sparkle'))
        .to([...refs.flowers.children], {
          keyframes: { scale: [1, 1.5, 1], rotation: [0, 25, 0] },
          duration: 0.6,
          stagger: 0.12,
          ease: 'power1.inOut',
        })
        .to(refs.monkey, { keyframes: { y: ['0%', '-40%', '0%', '-25%', '0%'] }, duration: 0.9 }, 0)
        .add(ctx.tilt.sway({ x: 0.4, y: -0.25, duration: 0.9 }), 0)
    },
  },
}
