import { h, onTap } from '../engine/dom.js'
import { LANGS } from '../engine/i18n.js'
import { contents, lessons } from '../engine/registry.js'

/**
 * The parent corner: sound, levels, what gets mixed up, and a reset.
 * Opened by holding the gear for two seconds; written for adults, so it uses text.
 *
 * @param {HTMLElement} host
 * @param {object} deps
 * @param {import('../kit/types.js').Services} deps.ctx
 * @param {() => void} deps.onChange something the menu shows has changed
 * @returns {() => void} close
 */
export function openParentCorner(host, { ctx, onChange }) {
  const { i18n, progress, voice } = ctx
  const overlay = h('div', { class: 'parents', attrs: { role: 'dialog', 'aria-modal': 'true' } })
  /** @type {(() => void)[]} */
  let offs = []
  let resetArmed = false
  let resetDone = false

  /**
   * @param {string} text
   * @param {() => void} action
   * @param {{ pressed?: boolean, danger?: boolean, armed?: boolean, name?: string }} [options]
   */
  function button(text, action, options = {}) {
    const node = h('button', {
      class: `pbtn${options.danger ? ' pbtn--danger' : ''}`,
      text,
      attrs: {
        type: 'button',
        'aria-pressed': options.pressed === undefined ? undefined : String(options.pressed),
      },
      data: { armed: options.armed ? '' : undefined, action: options.name },
    })
    offs.push(onTap(node, action))
    return node
  }

  function close() {
    offs.forEach((off) => off())
    offs = []
    overlay.remove()
  }

  function draw() {
    offs.forEach((off) => off())
    offs = []
    const lang = i18n.lang
    const langName = LANGS.find((entry) => entry.id === lang)?.name ?? lang
    const soundOn = progress.settings().sound

    const voiceRows = LANGS.map((entry) => {
      const status = voice.status(entry.id)
      const label = status === 'ok' ? 'voiceOk' : status === 'none' ? 'voiceNone' : 'voiceUnknown'
      return h(
        'p',
        { data: { voice: entry.id, status } },
        h('strong', { text: `${entry.name}: ` }),
        i18n.t(label),
      )
    })

    const levelRows = [...lessons.values()].map((lesson) => {
      const current = progress.lesson(lang, lesson.id).level
      return h(
        'div',
        { class: 'parents__row', data: { lesson: lesson.id } },
        h('span', { text: i18n.pick(lesson.title) }),
        h(
          'div',
          { class: 'pbtn-group' },
          ...lesson.levels.map((_, index) =>
            button(
              String(index + 1),
              () => {
                progress.setLevel(lang, lesson.id, index)
                draw()
              },
              { pressed: index === current },
            ),
          ),
        ),
      )
    })

    const mixups = [...contents.values()].flatMap((content) =>
      progress.confusions(lang, content.id).map((row) => {
        /** @param {string} id */
        const name = (id) => {
          const item = content.items.find((entry) => String(entry.id) === id)
          return item ? `${item.glyph} — ${item.names[lang]}` : id
        }
        return h(
          'tr',
          {},
          h('td', { text: name(row.expected) }),
          h('td', { text: name(row.chosen) }),
          h('td', { text: String(row.count) }),
        )
      }),
    )

    const sheet = h(
      'div',
      { class: 'parents__sheet' },
      h(
        'div',
        { class: 'parents__head' },
        h('h2', { text: i18n.t('parents') }),
        button(i18n.t('close'), close, { name: 'close' }),
      ),

      h(
        'div',
        { class: 'parents__row' },
        h('h3', { text: i18n.t('sound') }),
        button(
          i18n.t(soundOn ? 'on' : 'off'),
          () => {
            progress.setSetting('sound', !soundOn)
            if (soundOn) voice.stop()
            onChange()
            draw()
          },
          { pressed: soundOn, name: 'sound' },
        ),
      ),

      h('h3', { text: i18n.t('voices') }),
      ...voiceRows,

      h('h3', { text: i18n.t('levels') }),
      h('p', { class: 'parents__muted', text: i18n.t('progressLang', { lang: langName }) }),
      ...levelRows,

      h('h3', { text: i18n.t('mixups') }),
      mixups.length
        ? h(
            'table',
            {},
            h(
              'thead',
              {},
              h(
                'tr',
                {},
                h('th', { text: i18n.t('asked') }),
                h('th', { text: i18n.t('tapped') }),
                h('th', { text: i18n.t('times') }),
              ),
            ),
            h('tbody', {}, ...mixups),
          )
        : h('p', { class: 'parents__muted', text: i18n.t('mixupsEmpty') }),

      h('h3', { text: i18n.t('reset') }),
      button(
        i18n.t(resetDone ? 'resetDone' : resetArmed ? 'resetConfirm' : 'reset'),
        () => {
          if (resetDone) return
          if (!resetArmed) {
            resetArmed = true
          } else {
            progress.reset()
            resetArmed = false
            resetDone = true
            onChange()
          }
          draw()
        },
        { danger: true, armed: resetArmed, name: 'reset' },
      ),

      h('p', { class: 'parents__muted', text: i18n.t('build', { date: __BUILD_DATE__ }) }),
    )
    overlay.replaceChildren(sheet)
  }

  draw()
  host.append(overlay)
  return close
}
