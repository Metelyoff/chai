import crateIcon from '~icons/fluent-emoji-flat/package'
import starIcon from '~icons/fluent-emoji-flat/star'
import { gsap, pop, wobble } from '../../anim.js'
import { buildScene, cover, setMarks } from './scene.js'
import './theme.css'

/**
 * A launch site on a small moon, with a little alien as ground crew.
 * Every stage is a rocket on the pad: each right answer loads one cell of fuel,
 * and the last one sends the rocket off to a new planet.
 *
 * @type {import('../../types.js').Theme}
 */
export default {
  id: 'space',
  cover,
  countable: { icon: starIcon, collector: crateIcon },
  phrases: {
    intro: { uk: 'Запускаймо ракети!', en: "Let's launch the rockets!", cs: 'Odstartujeme rakety!' },
    groupDone: { uk: 'Ракета полетіла!', en: 'The rocket is off!', cs: 'Raketa odletěla!' },
    win: { uk: 'Усі ракети в космосі!', en: 'All the rockets are in space!', cs: 'Všechny rakety jsou ve vesmíru!' },
  },

  build(scene) {
    return buildScene(scene)
  },

  timelines: {
    /** A new rocket rolls onto the pad, its tank empty. */
    enter(refs, { group, groups, steps }, ctx) {
      if (group === 0) setMarks(refs.planets, groups, refs.planetIcon)
      setMarks(refs.gauge, steps)
      // A tank of more than ten cells draws them finer (see `data-long` in the style).
      refs.gauge.style.setProperty('--n', String(steps))
      refs.gauge.toggleAttribute('data-long', steps > 10)
      return gsap
        .timeline()
        .set(refs.flame, { opacity: 0, scaleY: 0.4 })
        .fromTo(
          refs.ship,
          { xPercent: 170, yPercent: 0, x: 0, opacity: 0 },
          { xPercent: 0, opacity: 1, duration: 0.55, ease: 'power3.out' },
        )
        .call(() => ctx.sfx.play('thud'), [], 0.4)
    },

    /** The engine coughs: a short puff of flame. */
    correct(refs, tile) {
      return gsap
        .timeline()
        .add(pop(tile))
        .to(refs.flame, { keyframes: { opacity: [0, 0.9, 0], scaleY: [0.4, 0.8, 0.4] }, duration: 0.4 }, 0)
        .to(refs.buddy, { y: '-18%', duration: 0.16, ease: 'power2.out' }, 0)
        .to(refs.buddy, { y: 0, duration: 0.3, ease: 'bounce.out' }, 0.16)
    },

    wrong(refs, tile) {
      return gsap
        .timeline()
        .add(wobble(tile))
        .to(refs.buddy, { keyframes: { rotation: [0, -12, 10, -6, 0] }, duration: 0.5, ease: 'power1.inOut' }, 0)
        .to(refs.ship, { keyframes: { x: [0, -4, 4, -2, 0] }, duration: 0.3, ease: 'power1.inOut' }, 0)
    },

    /** One more cell of fuel; a full tank is lift-off. */
    progress(refs, { group, step, groupDone }, ctx) {
      const cell = /** @type {HTMLElement | undefined} */ (refs.gauge.children[step - 1])
      const timeline = gsap.timeline()
      if (cell) {
        timeline
          .call(() => {
            cell.dataset.lit = ''
            ctx.sfx.play('click')
          })
          .fromTo(cell, { scaleX: 1.8 }, { scaleX: 1, duration: 0.3, ease: 'back.out(3)' })
      }
      if (!groupDone) return timeline

      const planet = /** @type {HTMLElement | undefined} */ (refs.planets.children[group])
      timeline
        .addLabel('launch')
        .call(() => ctx.sfx.play('whoosh'))
        .to(refs.flame, { opacity: 1, scaleY: 1, duration: 0.15 })
        .to(refs.ship, { keyframes: { x: [0, -3, 3, -3, 3, -2, 2, 0] }, duration: 0.45, ease: 'none' })
        .to(refs.flame, { keyframes: { scaleY: [1, 1.25, 0.95, 1.3] }, duration: 0.45, ease: 'none' }, '<')
        .call(() => ctx.sfx.fanfare())
        .to(refs.ship, { yPercent: -460, duration: 0.85, ease: 'power2.in' })
        .to(refs.buddy, { keyframes: { y: ['0%', '-35%', '0%'] }, duration: 0.5, ease: 'power1.inOut' }, '<0.2')
        .set(refs.ship, { opacity: 0 })
        // The camera follows the rocket up and comes back.
        .add(ctx.tilt.sway({ x: 0.2, y: -0.6, duration: 1.4 }), 'launch+=0.3')
      if (planet) {
        timeline
          .call(() => {
            planet.dataset.lit = ''
            ctx.sfx.play('sparkle')
          })
          // Not rendered ahead of its turn: a `fromTo` deep in a timeline would jump to its start at once.
          .fromTo(planet, { scale: 1.7 }, { scale: 1, duration: 0.4, ease: 'back.out(3)', immediateRender: false })
      }
      return timeline.to({}, { duration: 0.2 })
    },

    /** One cell of fuel is lost. */
    regress(refs, { step }, ctx) {
      const cell = /** @type {HTMLElement | undefined} */ (refs.gauge.children[step])
      const timeline = gsap.timeline()
      if (!cell) return timeline
      return timeline
        .to(cell, { scaleX: 0.3, duration: 0.12, ease: 'power2.in' })
        .call(() => {
          delete cell.dataset.lit
          ctx.sfx.play('pop')
        })
        .to(cell, { scaleX: 1, duration: 0.16, ease: 'power2.out' })
    },

    win(refs, ctx) {
      return gsap
        .timeline()
        .call(() => ctx.sfx.play('sparkle'))
        .to([...refs.planets.children], {
          keyframes: { scale: [1, 1.5, 1], rotation: [0, 25, 0] },
          duration: 0.6,
          stagger: 0.12,
          ease: 'power1.inOut',
        })
        .to(refs.buddy, { keyframes: { y: ['0%', '-40%', '0%', '-25%', '0%'] }, duration: 0.9 }, 0)
    },
  },
}
