import flagCz from '~icons/circle-flags/cz'
import flagGb from '~icons/circle-flags/gb'
import flagUa from '~icons/circle-flags/ua'
import gearIcon from '~icons/fluent-emoji-flat/gear'
import mutedIcon from '~icons/fluent-emoji-flat/muted-speaker'
import starIcon from '~icons/fluent-emoji-flat/star'
import { h, icon, onHold, onTap } from '../engine/dom.js'
import { LANGS } from '../engine/i18n.js'
import { lessonsOf, themes } from '../engine/registry.js'
import { createScope } from '../engine/scope.js'
import { TOPICS } from '../topics.js'
import { openParentCorner } from './parent-corner.js'

/** @type {Record<string, string>} */
const FLAGS = { ua: flagUa, gb: flagGb, cz: flagCz }
const HOLD_MS = 2000

/**
 * The menu: three flags, the parents' gear, and every topic with its lessons as portholes.
 * A child taps a porthole and plays; nothing here needs reading.
 *
 * @param {HTMLElement} root
 * @param {object} deps
 * @param {import('../kit/types.js').Services} deps.ctx
 * @param {import('../engine/router.js').Router} deps.router
 * @returns {() => void} leave the menu
 */
export function showMenu(root, { ctx, router }) {
  const scope = createScope({ speed: ctx.speed })
  const menu = h('main', { class: 'menu' })
  root.replaceChildren(menu)
  /** Listeners of the current drawing; replaced on every redraw. @type {(() => void)[]} */
  let offs = []
  /** @type {(() => void) | undefined} */
  let closeParents

  function draw() {
    offs.forEach((off) => off())
    offs = []
    const { i18n, voice, progress, sfx } = ctx

    const langs = h('div', { class: 'langs', attrs: { role: 'group' } })
    for (const lang of LANGS) {
      const noVoice = voice.status(lang.id) === 'none'
      const button = h(
        'button',
        {
          class: 'lang',
          attrs: { type: 'button', 'aria-label': lang.name, 'aria-pressed': String(i18n.lang === lang.id) },
          data: { lang: lang.id, voice: voice.status(lang.id) },
        },
        icon(FLAGS[lang.flag], 'lang__flag'),
        noVoice && icon(mutedIcon, 'lang__muted'),
      )
      offs.push(
        onTap(button, () => {
          sfx.play('tap')
          progress.setSetting('lang', lang.id)
          i18n.set(lang.id)
          // Hearing the new language at once also tells whether the device can speak it.
          voice.say(lang.id, i18n.parts(TOPICS[0].title))
        }),
      )
      langs.append(button)
    }

    const gear = h(
      'button',
      { class: 'hud-btn gear', attrs: { type: 'button', 'aria-label': i18n.t('parents') } },
      icon(gearIcon),
    )
    const gearHint = h('span', { class: 'gear__hint', text: i18n.t('holdHint') })
    gearHint.hidden = true
    gear.append(gearHint)
    let heldAt = 0
    offs.push(
      onHold(gear, HOLD_MS, () => {
        heldAt = Date.now()
        gearHint.hidden = true
        closeParents?.()
        closeParents = openParentCorner(root, { ctx, onChange: draw })
      }),
      // A short tap only tells an adult what to do.
      onTap(gear, () => {
        if (Date.now() - heldAt < 1000) return
        gearHint.hidden = false
        scope.timeout(() => (gearHint.hidden = true), 2500)
      }),
    )

    const sections = TOPICS.flatMap((topic) => {
      const lessons = lessonsOf(topic.id)
      if (lessons.length === 0) return []
      const title = h(
        'button',
        { class: 'topic__title', attrs: { type: 'button' } },
        icon(topic.icon),
        h('span', { text: i18n.t(topic.title) }),
      )
      offs.push(onTap(title, () => void voice.say(i18n.lang, i18n.parts(topic.title))))

      const grid = h('div', { class: 'topic__grid' })
      for (const lesson of lessons) {
        const stars = progress.lesson(i18n.lang, lesson.id).stars
        const card = h(
          'button',
          {
            class: 'card',
            attrs: { type: 'button', 'aria-label': `${i18n.pick(lesson.title)}. ${i18n.t('stars', { n: stars })}` },
            data: { lesson: lesson.id, stars },
          },
          h('span', { class: 'card__window', html: themes.get(lesson.theme)?.cover ?? '' }),
          h(
            'span',
            { class: 'card__stars' },
            ...[1, 2, 3].map((n) => icon(starIcon, n <= stars ? 'card__star card__star--lit' : 'card__star')),
          ),
        )
        card.querySelectorAll('.card__star--lit').forEach((star) => star.setAttribute('data-lit', ''))
        offs.push(
          onTap(card, () => {
            sfx.play('tap')
            router.go(`/lesson/${lesson.id}`)
          }),
        )
        grid.append(card)
      }
      return [h('section', { class: 'topic', data: { topic: topic.id } }, title, grid)]
    })

    menu.replaceChildren(h('header', { class: 'menu__bar' }, langs, gear), ...sections)
    document.documentElement.lang = i18n.lang
  }

  scope.add(ctx.i18n.onChange(draw))
  // Voices load late on some devices; the flags learn it then.
  scope.add(ctx.voice.onChange(draw))
  scope.add(() => {
    offs.forEach((off) => off())
    closeParents?.()
    ctx.voice.stop()
    menu.remove()
  })
  draw()

  return () => scope.dispose()
}
