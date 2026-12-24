import mutedIcon from '~icons/fluent-emoji-flat/muted-speaker'
import starIcon from '~icons/fluent-emoji-flat/star'
import { h, icon, onTap } from '../engine/dom.js'
import { LANGS } from '../engine/i18n.js'
import { clampLevel, contents, lessonsOf, themes } from '../engine/registry.js'
import { TOPICS } from '../topics.js'
import { FLAGS } from './flags.js'

const CLOSE_ICON =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>'

/** Buttons of a part that gets rebuilt: their listeners go when the part does. */
function part() {
  /** @type {(() => void)[]} */
  let offs = []
  return {
    /**
     * @template {HTMLElement} T
     * @param {T} node
     * @param {() => void} action
     * @returns {T}
     */
    tap(node, action) {
      offs.push(onTap(node, action))
      return node
    },
    clear() {
      offs.forEach((off) => off())
      offs = []
    },
  }
}

/**
 * The parent corner: sound, the tilt, the level of every lesson, what gets mixed up, and a reset.
 * Opened by holding the gear for two seconds; written for adults, so it uses text.
 *
 * The sheet is built once and then updated in place: a tap changes only what it is about,
 * so the sheet never jumps back to its top under the finger.
 *
 * @param {HTMLElement} host
 * @param {object} deps
 * @param {import('../kit/types.js').Services} deps.ctx
 * @param {() => void} deps.onChange something the menu shows has changed
 * @returns {() => void} close
 */
export function openParentCorner(host, { ctx, onChange }) {
  const { i18n, progress, voice, sfx, tilt } = ctx
  /**
   * Whose stars, levels and mix-ups are on screen. Progress is kept per language, so a parent can
   * look at any of them; the language of the game itself is chosen with the flags of the menu.
   * @type {import('../engine/i18n.js').Lang}
   */
  let viewLang = i18n.lang
  let closed = false
  const fixed = part()
  const lessonButtons = part()
  const resetButtons = part()

  // ── head ────────────────────────────────────────────────────────────
  const closeButton = fixed.tap(
    h(
      'button',
      { class: 'parents__close', attrs: { type: 'button', 'aria-label': i18n.t('close') }, data: { action: 'close' } },
      icon(CLOSE_ICON),
    ),
    close,
  )
  const head = h(
    'header',
    { class: 'parents__head' },
    h('h2', { text: i18n.t('parents'), attrs: { id: 'parents-title' } }),
    closeButton,
  )

  // ── sound ───────────────────────────────────────────────────────────
  const soundSwitch = fixed.tap(
    h(
      'button',
      { class: 'pswitch', attrs: { type: 'button', role: 'switch' }, data: { action: 'sound' } },
      h('span', { text: i18n.t('sound') }),
      h('span', { class: 'pswitch__track' }, h('span', { class: 'pswitch__knob' })),
    ),
    () => {
      const on = !progress.settings().sound
      progress.setSetting('sound', on)
      // Turning it on answers with a sound, so the adult hears that it works.
      if (on) sfx.play('tap')
      else voice.stop()
      drawSound()
    },
  )
  function drawSound() {
    soundSwitch.setAttribute('aria-checked', String(progress.settings().sound))
  }

  // ── the picture leans with the device ───────────────────────────────
  const tiltSwitch = fixed.tap(
    h(
      'button',
      {
        class: 'pswitch',
        attrs: { type: 'button', role: 'switch', 'aria-describedby': 'parents-tilt-note' },
        data: { action: 'tilt' },
      },
      h('span', { text: i18n.t('tilt') }),
      h('span', { class: 'pswitch__track' }, h('span', { class: 'pswitch__knob' })),
    ),
    () => {
      progress.setSetting('tilt', !progress.settings().tilt)
      drawTilt()
    },
  )
  // For a device that gives its motion sensor only when asked from a tap (iOS).
  const tiltAsk = h('button', {
    class: 'pbtn ptilt__ask',
    text: i18n.t('tiltAsk'),
    attrs: { type: 'button' },
    data: { action: 'tilt-ask' },
  })
  // In the page from the start and empty until there is something to say, so the switch can point at it.
  const tiltNote = h('p', {
    class: 'parents__muted ptilt__note',
    attrs: { id: 'parents-tilt-note' },
    data: { tiltNote: '' },
  })
  let asking = false
  function askTilt() {
    if (asking) return
    asking = true
    const answered = () => {
      asking = false
      if (closed) return
      drawTilt()
      // After a yes the button is gone. Not every browser had put the focus on it, so it is given here.
      if (!tiltAsk.isConnected) tiltSwitch.focus({ preventScroll: true })
    }
    tilt.request().then(answered, answered)
  }
  // The browser's own `click`, not `onTap`: iOS answers only when it is asked while a tap is being
  // handled, and the `pointerup` on the window that `onTap` acts on may not count as one.
  tiltAsk.addEventListener('click', askTilt)

  /** The status the tilt row was drawn for. */
  let tiltDrawn = ''
  function drawTilt() {
    tiltSwitch.setAttribute('aria-checked', String(progress.settings().tilt))
    // `off` while the switch is off: then there is nothing to ask for and nothing to explain.
    const status = tilt.status()
    tiltDrawn = status
    // The button is in the sheet only while there is something to ask. The focus must not go with it.
    if (status === 'needs-permission') tiltSwitch.after(tiltAsk)
    else {
      if (document.activeElement === tiltAsk) tiltSwitch.focus({ preventScroll: true })
      tiltAsk.remove()
    }
    tiltNote.hidden = status !== 'unsupported'
    tiltNote.textContent = status === 'unsupported' ? i18n.t('tiltNone') : ''
  }

  // ── whose progress ──────────────────────────────────────────────────
  const tabs = LANGS.map((lang) =>
    fixed.tap(
      h(
        'button',
        { class: 'ptab', attrs: { type: 'button' }, data: { view: lang.id } },
        icon(FLAGS[lang.flag], 'ptab__flag'),
        h('span', { class: 'ptab__name', text: lang.name }),
      ),
      () => {
        if (viewLang === lang.id) return
        viewLang = lang.id
        drawTabs()
        drawLessons()
        drawMixups()
      },
    ),
  )
  const voiceNote = h('p', { class: 'parents__muted parents__voice' })
  function drawTabs() {
    LANGS.forEach((lang, index) => {
      const tab = tabs[index]
      const status = voice.status(lang.id)
      tab.setAttribute('aria-pressed', String(lang.id === viewLang))
      tab.dataset.voice = status
      const mark = tab.querySelector('.ptab__muted')
      if (status !== 'none') mark?.remove()
      else if (!mark) tab.append(icon(mutedIcon, 'ptab__muted'))
    })
    // Said only when there is something to say: a language the device speaks needs no line.
    const status = voice.status(viewLang)
    voiceNote.hidden = status === 'ok'
    voiceNote.dataset.status = status
    voiceNote.textContent = status === 'ok' ? '' : i18n.t(status === 'none' ? 'voiceNone' : 'voiceUnknown')
  }

  // ── lessons, in the order of the menu ───────────────────────────────
  const lessonList = h('ul', { class: 'plessons' })
  function drawLessons() {
    lessonButtons.clear()
    const rows = TOPICS.flatMap((topic) => lessonsOf(topic.id)).map((lesson) => {
      const saved = progress.lesson(viewLang, lesson.id)
      const name = i18n.pick(lesson.title)
      const note = h('p', { class: 'plesson__note' })
      const buttons =
        lesson.levels.length > 1
          ? lesson.levels.map((_, index) =>
              lessonButtons.tap(
                h('button', {
                  class: 'pseg',
                  text: String(index + 1),
                  attrs: { type: 'button', 'aria-label': i18n.t('levelN', { n: index + 1 }) },
                  data: { level: index },
                }),
                () => {
                  progress.setLevel(viewLang, lesson.id, index)
                  show(index)
                  onChange()
                },
              ),
            )
          : []
      const stars = h(
        'span',
        {
          class: 'plesson__stars',
          attrs: { role: 'img', 'aria-label': i18n.t('stars', { n: saved.stars }) },
          data: { stars: saved.stars },
        },
        ...[1, 2, 3].map((n) => {
          const star = icon(starIcon, 'plesson__star')
          if (n <= saved.stars) star.dataset.lit = ''
          return star
        }),
      )
      const row = h(
        'li',
        { class: 'plesson', data: { lesson: lesson.id } },
        h('span', {
          class: 'plesson__thumb',
          html: themes.get(lesson.theme)?.cover ?? '',
          attrs: { 'aria-hidden': 'true' },
        }),
        h('div', { class: 'plesson__title', text: name }),
        stars,
        buttons.length > 0 &&
          h('div', { class: 'plesson__levels', attrs: { role: 'group', 'aria-label': name } }, ...buttons),
        note,
      )

      /** Only the pressed button and the line under it change: nothing else moves. @param {number} level */
      function show(level) {
        row.dataset.level = String(level)
        buttons.forEach((button, index) => button.setAttribute('aria-pressed', String(index === level)))
        note.replaceChildren(
          h('strong', { text: `${i18n.t('levelN', { n: level + 1 })}: ` }),
          i18n.pick(lesson.levelNotes[level]),
        )
      }
      show(clampLevel(lesson.levels, saved.level))
      return row
    })
    lessonList.replaceChildren(...rows)
  }

  // ── what gets mixed up ──────────────────────────────────────────────
  const mixHint = h('p', { class: 'parents__muted', text: i18n.t('mixupsHint') })
  const mixEmpty = h('p', { class: 'parents__muted', text: i18n.t('mixupsEmpty') })
  const mixList = h('ul', { class: 'pmixes' })
  function drawMixups() {
    /** The same pair may come from two content sets. @type {Map<string, number>} */
    const pairs = new Map()
    for (const content of contents.values()) {
      /** @param {string} id */
      const glyph = (id) => content.items.find((item) => String(item.id) === id)?.glyph ?? id
      for (const { expected, chosen, count } of progress.confusions(viewLang, content.id)) {
        const pair = `${glyph(expected)} → ${glyph(chosen)}`
        pairs.set(pair, (pairs.get(pair) ?? 0) + count)
      }
    }
    const sorted = [...pairs].sort((a, b) => b[1] - a[1])
    mixList.replaceChildren(
      ...sorted.map(([pair, count]) =>
        h(
          'li',
          { class: 'pmix' },
          h('span', { text: pair }),
          h('span', { class: 'pmix__count', text: `×${count}` }),
        ),
      ),
    )
    mixList.hidden = mixHint.hidden = sorted.length === 0
    mixEmpty.hidden = sorted.length > 0
  }

  // ── reset ───────────────────────────────────────────────────────────
  const resetBox = h('div', { class: 'preset' })
  // In the page from the start, so a screen reader announces the text when it arrives.
  const resetStatus = h('p', { class: 'parents__muted parents__status', attrs: { role: 'status' } })

  /** @param {boolean} asking @returns {HTMLElement} the button to put the focus on */
  function drawReset(asking) {
    resetButtons.clear()
    if (!asking) {
      const button = resetButtons.tap(
        h('button', {
          class: 'pbtn pbtn--danger',
          text: i18n.t('reset'),
          attrs: { type: 'button' },
          data: { action: 'reset' },
        }),
        () => {
          resetStatus.textContent = ''
          drawReset(true).focus({ preventScroll: true })
          // The question is taller than the button it replaces, and it is the last thing in the sheet.
          sheet.scrollTop = sheet.scrollHeight
        },
      )
      resetBox.replaceChildren(button)
      return button
    }
    const confirm = resetButtons.tap(
      h('button', {
        class: 'pbtn pbtn--erase',
        text: i18n.t('resetYes'),
        attrs: { type: 'button' },
        data: { action: 'reset-confirm' },
      }),
      () => {
        progress.reset()
        drawLessons()
        drawMixups()
        onChange()
        drawReset(false).focus({ preventScroll: true })
        resetStatus.textContent = i18n.t('resetDone')
      },
    )
    const cancel = resetButtons.tap(
      h('button', {
        class: 'pbtn',
        text: i18n.t('cancel'),
        attrs: { type: 'button' },
        data: { action: 'reset-cancel' },
      }),
      () => drawReset(false).focus({ preventScroll: true }),
    )
    resetBox.replaceChildren(
      h('p', { class: 'preset__ask', text: i18n.t('resetAsk') }),
      h('div', { class: 'preset__actions' }, confirm, cancel),
    )
    return cancel
  }

  // ── the sheet ───────────────────────────────────────────────────────
  const sheet = h(
    'div',
    { class: 'parents__sheet', attrs: { tabindex: '-1' } },
    head,
    h(
      'div',
      { class: 'parents__body' },
      soundSwitch,
      tiltSwitch,
      tiltNote,
      h(
        'section',
        { class: 'parents__section' },
        h('h3', { text: i18n.t('progressFor'), attrs: { id: 'parents-progress' } }),
        h('div', { class: 'ptabs', attrs: { role: 'group', 'aria-labelledby': 'parents-progress' } }, ...tabs),
        voiceNote,
        lessonList,
        h('p', { class: 'parents__muted', text: i18n.t('levelAuto') }),
      ),
      h(
        'section',
        { class: 'parents__section' },
        h('h3', { text: i18n.t('mixups') }),
        mixHint,
        mixEmpty,
        mixList,
      ),
      h(
        'section',
        { class: 'parents__section' },
        resetBox,
        resetStatus,
        h('p', { class: 'parents__muted parents__build', text: i18n.t('build', { date: __BUILD_DATE__ }) }),
      ),
    ),
  )
  // A separate element under the sheet: a listener on the overlay itself would also hear every
  // press inside the sheet and close it.
  const backdrop = fixed.tap(h('div', { class: 'parents__backdrop' }), close)
  const overlay = h(
    'div',
    { class: 'parents', attrs: { role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'parents-title' } },
    backdrop,
    sheet,
  )

  /** @param {KeyboardEvent} event */
  function onKey(event) {
    if (event.key === 'Escape') close()
  }

  const stops = [
    // Voices load late on some devices, and a failed attempt to speak marks a language as silent.
    voice.onChange(drawTabs),
    // Another tab has saved something.
    progress.onChange(() => {
      drawSound()
      drawTilt()
      drawLessons()
      drawMixups()
    }),
    () => tiltAsk.removeEventListener('click', askTilt),
  ]
  // Whether a device has to be asked is known only once it has, or has not, sent a reading: Android
  // sends them unasked, a laptop sends an empty one. So the sensor is listened to while the sheet is
  // open, and the question or the note follows what it turns out to be. A device that lies still
  // sends its first reading without the lean changing, hence the second look a moment later.
  const redrawTilt = () => {
    if (!closed && tilt.status() !== tiltDrawn) drawTilt()
  }
  const tiltLook = setTimeout(redrawTilt, 700)
  stops.push(tilt.subscribe(redrawTilt), () => clearTimeout(tiltLook))
  // What is behind the sheet takes no focus and no screen reader while the sheet is open.
  const covered = [...host.children].filter((node) => !node.hasAttribute('inert'))

  function close() {
    if (closed) return
    closed = true
    for (const buttons of [fixed, lessonButtons, resetButtons]) buttons.clear()
    stops.forEach((stop) => stop())
    document.removeEventListener('keydown', onKey)
    covered.forEach((node) => node.removeAttribute('inert'))
    overlay.remove()
    // The menu may have been redrawn meanwhile, so the gear is looked up now.
    const gear = host.querySelector('.gear')
    if (gear instanceof HTMLElement) gear.focus({ preventScroll: true })
  }

  drawSound()
  drawTilt()
  drawTabs()
  drawLessons()
  drawMixups()
  drawReset(false)
  covered.forEach((node) => node.setAttribute('inert', ''))
  host.append(overlay)
  document.addEventListener('keydown', onKey)
  sheet.focus({ preventScroll: true })
  return close
}
