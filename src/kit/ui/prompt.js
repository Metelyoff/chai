import homeIcon from '~icons/fluent-emoji-flat/house'
import mutedIcon from '~icons/fluent-emoji-flat/muted-speaker'
import speakerIcon from '~icons/fluent-emoji-flat/speaker-high-volume'
import { h, icon, onTap } from '../../engine/dom.js'

/**
 * The two round buttons every lesson has: home (top left, a plain tap) and the speaker that says
 * the task again. When the device cannot speak the language, the speaker shows what to look for
 * instead, so the lesson stays playable in silence.
 *
 * @param {object} deps
 * @param {import('../types.js').Services} deps.ctx
 * @param {import('../../engine/scope.js').Scope} deps.scope
 * @param {() => void} deps.onHome
 */
export function createPrompt({ ctx, scope, onHome }) {
  /** @type {(() => void) | undefined} */
  let repeat
  /** @type {string | undefined} */
  let visual

  const home = h('button', { class: 'hud-btn hud-btn--home', attrs: { type: 'button' } }, icon(homeIcon))
  const speakerPicture = h('span', { class: 'hud-btn__picture' })
  const target = h('span', { class: 'hud-target', attrs: { 'aria-live': 'polite' } })
  const speaker = h('button', { class: 'hud-btn hud-btn--say', attrs: { type: 'button' } }, speakerPicture)
  const element = h('div', { class: 'hud' }, home, h('div', { class: 'hud__say' }, target, speaker))

  function render() {
    const canSpeak = ctx.voice.canSpeak(ctx.i18n.lang)
    home.setAttribute('aria-label', ctx.i18n.t('home'))
    speaker.setAttribute('aria-label', ctx.i18n.t('repeat'))
    speakerPicture.replaceChildren(icon(canSpeak ? speakerIcon : mutedIcon))
    element.dataset.voice = canSpeak ? 'on' : 'off'
    target.textContent = visual ?? ''
    // More than a glyph or two ("1 → 10"): the stylesheet lets it shrink in a narrow scene.
    target.toggleAttribute('data-long', (visual ?? '').length > 2)
    target.hidden = canSpeak || !visual
  }

  scope.add(onTap(home, onHome))
  scope.add(
    onTap(speaker, () => {
      ctx.sfx.play('tap')
      repeat?.()
    }),
  )
  // A voice can turn out to be missing only after the first phrase was tried.
  scope.add(ctx.voice.onChange(render))
  render()

  return {
    element,
    /** @param {{ visual?: string, onRepeat?: () => void }} task */
    set(task) {
      visual = task.visual
      repeat = task.onRepeat
      render()
    },
  }
}

/** @typedef {ReturnType<typeof createPrompt>} Prompt */
