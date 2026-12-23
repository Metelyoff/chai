import collectorIcon from '~icons/fluent-emoji-flat/basket'
import countableIcon from '~icons/fluent-emoji-flat/star'
import { gsap, pop, wobble } from '../../anim.js'
import { buildScene, cover, setMarks } from './scene.js'
import './theme.css'

/**
 * TODO: the world of this theme in one or two sentences - who lives here and what the goal is.
 * Every stage of a lesson should visibly move toward that goal.
 *
 * A theme never knows which mechanic or content it is paired with: it only hears
 * "a stage begins", "right", "wrong", "one step done", "all done".
 *
 * @type {import('../../types.js').Theme}
 */
export default {
  id: '__ID__',
  cover,
  // What the `count` mechanic puts on the board to be counted, and where counted things go.
  countable: { icon: countableIcon, collector: collectorIcon },
  // TODO: write the phrases of this world. No phrase may need a number to agree with a noun.
  phrases: {
    intro: { uk: 'Починаймо!', en: "Let's begin!", cs: 'Začínáme!' },
    groupDone: { uk: 'Готово!', en: 'Done!', cs: 'Hotovo!' },
    win: { uk: 'Усе вийшло!', en: 'You did it all!', cs: 'Všechno se povedlo!' },
  },

  build(scene) {
    return buildScene(scene)
  },

  // Timelines move only transforms and opacity, and stay short: the child is waiting to go on.
  timelines: {
    /** A new stage begins: show how many steps it has. */
    enter(refs, { group, groups, steps }) {
      if (group === 0) setMarks(refs.groups, groups)
      setMarks(refs.steps, steps)
      return gsap.timeline().from(refs.hero, { scale: 0.6, opacity: 0, duration: 0.4, ease: 'back.out(2)' })
    },

    correct(refs, tile) {
      return gsap
        .timeline()
        .add(pop(tile))
        .to(refs.hero, { y: '-12%', duration: 0.15, ease: 'power2.out' }, 0)
        .to(refs.hero, { y: 0, duration: 0.3, ease: 'bounce.out' }, 0.15)
    },

    wrong(refs, tile) {
      return gsap
        .timeline()
        .add(wobble(tile))
        .to(refs.hero, { keyframes: { rotation: [0, -8, 6, -3, 0] }, duration: 0.5 }, 0)
    },

    /** One step closer; `groupDone` is the big moment of the stage. */
    progress(refs, { group, step, groupDone }, ctx) {
      const mark = refs.steps.children[step - 1]
      const timeline = gsap.timeline()
      if (mark) {
        timeline
          .call(() => {
            mark.dataset.lit = ''
            ctx.sfx.play('click')
          })
          .fromTo(mark, { scale: 1.6 }, { scale: 1, duration: 0.3, ease: 'back.out(3)' })
      }
      if (!groupDone) return timeline

      const groupMark = refs.groups.children[group]
      return timeline
        .call(() => ctx.sfx.fanfare())
        .to(refs.hero, { keyframes: { y: ['0%', '-30%', '0%'], rotation: [0, 360, 360] }, duration: 0.7 })
        .set(refs.hero, { rotation: 0 })
        .call(() => {
          if (groupMark) groupMark.dataset.lit = ''
        })
    },

    /** A mistake cost one step (only some mechanics do that): undo what `progress` showed. */
    regress(refs, { step }, ctx) {
      const mark = refs.steps.children[step]
      const timeline = gsap.timeline()
      if (!mark) return timeline
      return timeline
        .to(mark, { scale: 0.5, duration: 0.12, ease: 'power2.in' })
        .call(() => {
          delete mark.dataset.lit
          ctx.sfx.play('pop')
        })
        .to(mark, { scale: 1, duration: 0.16, ease: 'power2.out' })
    },

    win(refs, ctx) {
      return gsap
        .timeline()
        .call(() => ctx.sfx.play('sparkle'))
        .to([...refs.groups.children], {
          keyframes: { scale: [1, 1.5, 1] },
          duration: 0.5,
          stagger: 0.1,
        })
    },
  },
}
