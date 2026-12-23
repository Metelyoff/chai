import confetti from 'canvas-confetti'
import againIcon from '~icons/fluent-emoji-flat/counterclockwise-arrows-button'
import homeIcon from '~icons/fluent-emoji-flat/house'
import starIcon from '~icons/fluent-emoji-flat/star'
import { h, icon, onTap } from '../../engine/dom.js'
import { gsap, play } from '../anim.js'

/**
 * The end of every session: stars, confetti, and two big buttons - again, or home.
 * There is no losing screen; the smallest result is one star.
 *
 * @param {object} deps
 * @param {HTMLElement} deps.stage
 * @param {number} deps.stars 1 to 3
 * @param {boolean} deps.levelUp
 * @param {import('../types.js').Services} deps.ctx
 * @param {import('../../engine/scope.js').Scope} deps.scope
 * @param {() => void} deps.onAgain
 * @param {() => void} deps.onHome
 */
export async function showCelebration({ stage, stars, levelUp, ctx, scope, onAgain, onHome }) {
  const starNodes = [1, 2, 3].map((n) =>
    h('span', { class: 'win__star', data: { lit: n <= stars ? '' : undefined } }, icon(starIcon)),
  )
  const again = h('button', { class: 'big-btn big-btn--again', attrs: { type: 'button' } }, icon(againIcon))
  const home = h('button', { class: 'big-btn big-btn--home', attrs: { type: 'button' } }, icon(homeIcon))
  again.setAttribute('aria-label', ctx.i18n.t('again'))
  home.setAttribute('aria-label', ctx.i18n.t('home'))

  const canvas = h('canvas', { class: 'win__confetti', attrs: { 'aria-hidden': 'true' } })
  const panel = h(
    'div',
    { class: 'win__panel', attrs: { role: 'dialog', 'aria-label': ctx.i18n.t('stars', { n: stars }) } },
    h('div', { class: 'win__stars' }, ...starNodes),
    h('div', { class: 'win__actions' }, again, home),
  )
  const overlay = h('div', { class: 'win', data: { levelUp: levelUp ? '' : undefined } }, canvas, panel)
  stage.append(overlay)
  scope.add(() => overlay.remove())

  // Confetti draws on a canvas; skipped in tests and for people who asked for less motion.
  if (!ctx.isTest) {
    const shoot = confetti.create(canvas, { resize: true, useWorker: false })
    scope.add(() => shoot.reset())
    const burst = () =>
      shoot({
        particleCount: 90,
        spread: 80,
        startVelocity: 38,
        origin: { y: 0.65 },
        colors: ['#ffc93c', '#ff6b5e', '#3bc6a8', '#53c0dc', '#f4fbff'],
        disableForReducedMotion: true,
      })
    burst()
    if (stars === 3) scope.timeout(burst, 500)
  }

  const lit = starNodes.slice(0, stars)
  const timeline = gsap.timeline()
  timeline.from(panel, { scale: 0.9, opacity: 0, duration: 0.25, ease: 'power2.out' })
  lit.forEach((node, i) => {
    timeline
      .call(() => ctx.sfx.note(1 + i * 2), [], '>-0.05')
      .from(node, { scale: 0.4, opacity: 0, rotation: -40, duration: 0.35, ease: 'back.out(2.5)' }, '<')
  })
  timeline.from([again, home], { y: 30, opacity: 0, duration: 0.3, stagger: 0.08, ease: 'power2.out' })

  scope.add(onTap(again, onAgain))
  scope.add(onTap(home, onHome))
  await play(scope, timeline)
  // Until now the buttons were on their way in, and CSS kept them deaf: a child who is still
  // tapping where the tiles were must not close a screen he has not seen yet.
  overlay.dataset.ready = ''
}
