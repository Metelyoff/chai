import coinIcon from '~icons/fluent-emoji-flat/coin'
import bagIcon from '~icons/fluent-emoji-flat/money-bag'
import { h, icon } from '../../../engine/dom.js'
import { gsap, pop, wobble } from '../../anim.js'
import { buildScene, cover } from './scene.js'
import './theme.css'

/**
 * Pirate cove under the sea: an octopus in a pirate hat guards treasure chests.
 * Every stage is a chest with a lock; each right answer sets one part of the lock,
 * and the last one swings the lid open.
 *
 * @type {import('../../types.js').Theme}
 */
export default {
  id: 'pirate',
  cover,
  countable: { icon: coinIcon, collector: bagIcon },
  phrases: {
    intro: {
      uk: 'Відкрий піратські скрині!',
      en: 'Open the pirate chests!',
      cs: 'Otevři pirátské truhly!',
    },
    groupDone: { uk: 'Скриню відкрито!', en: 'The chest is open!', cs: 'Truhla je otevřená!' },
    win: { uk: 'Усі скарби твої!', en: 'All the treasure is yours!', cs: 'Všechny poklady jsou tvoje!' },
  },

  build(scene) {
    return buildScene(scene)
  },

  timelines: {
    /** A new chest drops onto the sand, its lock empty. */
    enter(refs, { group, groups, steps }, ctx) {
      if (group === 0) {
        refs.loot.replaceChildren(
          ...Array.from({ length: groups }, () => h('span', { class: 'loot__slot' }, icon(refs.gemIcon))),
        )
      }
      // A short code shows its digits; a long one becomes a row of studs.
      if (steps > 4) refs.lock.dataset.compact = ''
      else delete refs.lock.dataset.compact
      // Studs stand five to a row, in up to three rows. A longer code gets more of them in a row
      // and smaller, never a fourth row: the plate has to stay on the chest.
      refs.lock.style.setProperty('--across', String(Math.max(5, Math.ceil(steps / 3))))
      refs.lock.replaceChildren(...Array.from({ length: steps }, () => h('span', { class: 'lock__slot' })))

      return gsap
        .timeline()
        .set(refs.lid, { rotation: 0 })
        .set(refs.treasure, { opacity: 0, yPercent: 40, scale: 0.6 })
        .set(refs.glow, { opacity: 0, scale: 0.5 })
        .fromTo(
          refs.chest,
          { yPercent: -180, opacity: 0, scale: 1 },
          { yPercent: 0, opacity: 1, duration: 0.6, ease: 'bounce.out' },
        )
        .call(() => ctx.sfx.play('thud'), [], 0.28)
    },

    correct(refs, tile) {
      return gsap
        .timeline()
        .add(pop(tile))
        .to(refs.mascot, { y: '-18%', duration: 0.16, ease: 'power2.out' }, 0)
        .to(refs.mascot, { y: 0, duration: 0.3, ease: 'bounce.out' }, 0.16)
    },

    wrong(refs, tile) {
      return gsap
        .timeline()
        .add(wobble(tile))
        .to(refs.mascot, { keyframes: { rotation: [0, -10, 8, -5, 0] }, duration: 0.5, ease: 'power1.inOut' }, 0)
        .to(refs.chest, { keyframes: { x: [0, -4, 4, -2, 0] }, duration: 0.3, ease: 'power1.inOut' }, 0)
    },

    /** One part of the lock clicks into place; the last one opens the chest. */
    progress(refs, { step, group, glyph, groupDone }, ctx) {
      const slot = /** @type {HTMLElement | undefined} */ (refs.lock.children[step - 1])
      const timeline = gsap.timeline()
      if (slot) {
        timeline
          .call(() => {
            slot.textContent = refs.lock.dataset.compact === undefined ? (glyph ?? '') : ''
            slot.dataset.set = ''
            ctx.sfx.play('click')
          })
          .fromTo(slot, { scale: 0.5 }, { scale: 1, duration: 0.3, ease: 'back.out(3)' })
      }
      if (!groupDone) return timeline

      const lootSlot = /** @type {HTMLElement | undefined} */ (refs.loot.children[group])
      timeline
        .addLabel('open')
        .call(() => ctx.sfx.play('creak'))
        .to(refs.lid, { rotation: -68, duration: 0.5, ease: 'back.out(1.6)' })
        .to(refs.glow, { opacity: 1, scale: 1, duration: 0.4, ease: 'power2.out' }, '<')
        .to(refs.treasure, { opacity: 1, yPercent: -55, scale: 1, duration: 0.45, ease: 'back.out(2)' }, '<0.1')
        .call(() => ctx.sfx.fanfare(), [], '<')
        .to(refs.mascot, { y: '-30%', rotation: 360, duration: 0.6, ease: 'power2.out' }, '<')
        .to(refs.mascot, { y: 0, duration: 0.3, ease: 'bounce.out' })
        .set(refs.mascot, { rotation: 0 })
        // The camera leans in to look, and is back before the gem leaves: the gem aims at a row
        // that does not lean, and would miss it from a picture that is still moving.
        .add(ctx.tilt.sway({ x: -0.3, y: -0.35, duration: 1 }), 'open')

      // Coins fly out of the chest in a fan.
      refs.coins.forEach((/** @type {HTMLElement} */ coin, /** @type {number} */ i) => {
        const angle = (-150 + (120 / (refs.coins.length - 1)) * i) * (Math.PI / 180)
        timeline.fromTo(
          coin,
          { x: 0, y: 0, opacity: 1, scale: 0.5, rotation: 0 },
          {
            x: Math.cos(angle) * 130,
            y: Math.sin(angle) * 150,
            opacity: 0,
            scale: 1,
            rotation: 200,
            duration: 0.9,
            ease: 'power2.out',
            // Otherwise the coins would show before the lid opens.
            immediateRender: false,
          },
          0.75 + i * 0.03,
        )
      })

      // The gem travels to the row of loot at the top: one gem per opened chest.
      if (lootSlot) {
        timeline
          .call(() => {
            const from = refs.flyingGem.getBoundingClientRect()
            const to = lootSlot.getBoundingClientRect()
            gsap.set(refs.flyingGem, { x: 0, y: 0, scale: 1, opacity: 1 })
            gsap.to(refs.flyingGem, {
              x: to.left + to.width / 2 - (from.left + from.width / 2),
              y: to.top + to.height / 2 - (from.top + from.height / 2),
              scale: to.width / from.width,
              duration: 0.55,
              ease: 'power2.inOut',
            })
          })
          .to({}, { duration: 0.6 })
          .call(() => {
            lootSlot.dataset.lit = ''
            gsap.set(refs.flyingGem, { opacity: 0 })
            ctx.sfx.play('sparkle')
          })
          .fromTo(lootSlot, { scale: 1.5 }, { scale: 1, duration: 0.35, ease: 'back.out(3)', immediateRender: false })
      }

      return timeline
        .to(refs.chest, { yPercent: 30, opacity: 0, duration: 0.35, ease: 'power2.in' }, '+=0.25')
        .set(refs.treasure, { opacity: 0 })
    },

    /** The last part of the lock springs back out: its slot is empty again. */
    regress(refs, { step }, ctx) {
      const slot = /** @type {HTMLElement | undefined} */ (refs.lock.children[step])
      const timeline = gsap.timeline()
      if (!slot) return timeline
      return timeline
        .to(slot, { scale: 0.5, duration: 0.12, ease: 'power2.in' })
        .call(() => {
          slot.textContent = ''
          delete slot.dataset.set
          ctx.sfx.play('pop')
        })
        .to(slot, { scale: 1, duration: 0.16, ease: 'power2.out' })
    },

    win(refs, ctx) {
      return gsap
        .timeline()
        .call(() => ctx.sfx.play('sparkle'))
        .to([...refs.loot.children], {
          keyframes: { scale: [1, 1.5, 1], rotation: [0, 20, 0] },
          duration: 0.6,
          stagger: 0.12,
          ease: 'power1.inOut',
        })
        .to(refs.mascot, { keyframes: { y: ['0%', '-40%', '0%', '-25%', '0%'] }, duration: 0.9 }, 0)
    },
  },
}
