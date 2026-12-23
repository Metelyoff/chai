import './styles/dev-voice.css'
import { h, onTap } from '../engine/dom.js'
import { LANG_IDS } from '../engine/i18n.js'
import { gameLines } from '../kit/voice-lines.js'

/** @typedef {import('../kit/types.js').Lang} Lang */
/** @typedef {import('../kit/voice-lines.js').SpokenLine} SpokenLine */

const clips = /** @type {Record<string, string>} */ (
  import.meta.glob('../assets/audio/*/*.mp3', { eager: true, query: '?url', import: 'default' })
)
const manifests = /** @type {Record<string, Record<string, { source?: string }>>} */ (
  import.meta.glob('../assets/audio/*/lines.json', { eager: true, import: 'default' })
)

/** The parent's flags and notes, kept apart from the game's progress. */
const STORAGE_KEY = 'chai:voice-review'
/** The breath between two sentences when the whole list is played. */
const GAP_MS = 700

const NAMES = { uk: 'Українська', en: 'English', cs: 'Čeština' }
const TONES = {
  task: 'завдання',
  count: 'лічба',
  found: 'знайдено',
  hint: 'підказка',
  cheer: 'похвала',
  invite: 'запрошення',
}
const STATES = { recorded: 'є запис', manual: 'ручний запис', none: 'немає запису' }

/** @typedef {{ flag?: boolean, note?: string }} Mark */

/** @returns {Record<string, Mark>} */
function loadMarks() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') ?? {}
  } catch {
    return {}
  }
}

/** @param {SpokenLine} line */
const keyOf = (line) => `${line.lang}:${line.id}`
/** @param {SpokenLine} line */
const urlOf = (line) => clips[`../assets/audio/${line.lang}/${line.id}.mp3`]

/** @param {SpokenLine} line @returns {keyof typeof STATES} */
function stateOf(line) {
  if (!urlOf(line)) return 'none'
  const entry = manifests[`../assets/audio/${line.lang}/lines.json`]?.[line.id]
  // A clip with no entry yet was put there by hand.
  return entry && entry.source !== 'manual' ? 'recorded' : 'manual'
}

/**
 * Development only: every sentence the game can say, to listen to its recording and to mark
 * what has to be recorded again.
 *
 * @param {HTMLElement} root
 * @returns {() => void} leave
 */
export function showVoiceBoard(root) {
  const lines = gameLines()
  const marks = loadMarks()

  /** @type {Lang} */
  let lang = LANG_IDS[0]
  let selected = 0
  /** @type {'off' | 'playing' | 'paused'} whether the whole list is being played */
  let run = 'off'
  /** @type {HTMLAudioElement | null} */
  let sound = null
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let timer
  /** @type {HTMLElement[]} */
  let rows = []
  /** @type {(() => void)[]} */
  const fixedOffs = []
  /** @type {(() => void)[]} */
  let rowOffs = []

  /** @param {string} text @param {() => void} action @param {string} [className] */
  function button(text, action, className = 'voice__btn') {
    const node = h('button', { class: className, text, attrs: { type: 'button' } })
    fixedOffs.push(onTap(node, action))
    return node
  }

  const status = h('p', { class: 'voice__status', attrs: { role: 'status' } })
  const tabs = LANG_IDS.map((id) => button('', () => showLang(id), 'voice__tab'))
  const playAll = button('Слухати все підряд', () => {
    run = 'playing'
    step(selected)
  })
  const pause = button('Пауза', togglePause)
  const stopButton = button('Стоп', () => {
    stop()
    status.textContent = 'Зупинено.'
  })
  const copy = button('', copyFlagged)
  const output = h('textarea', {
    class: 'voice__output',
    attrs: { readonly: true, rows: 6, 'aria-label': 'Позначені рядки', hidden: true },
  })
  const list = h('ol', { class: 'voice__list' })

  // ── sound ───────────────────────────────────────────────────────────
  function silence() {
    clearTimeout(timer)
    if (!sound) return
    sound.onended = sound.onerror = null
    sound.pause()
    sound = null
  }

  function drawControls() {
    pause.textContent = run === 'paused' ? 'Далі' : 'Пауза'
    pause.disabled = stopButton.disabled = run === 'off'
  }

  function stop() {
    silence()
    run = 'off'
    drawControls()
  }

  /**
   * @param {string} url
   * @param {() => void} then when it has been heard, or cannot be
   */
  function play(url, then) {
    silence()
    const audio = new Audio(url)
    sound = audio
    const broken = () => {
      if (sound !== audio) return
      status.textContent = 'Не вдалося відтворити запис.'
      then()
    }
    audio.onended = then
    audio.onerror = broken
    audio.play().catch((error) => {
      // `AbortError` is our own pause arriving before the sound started.
      if (error.name !== 'AbortError') broken()
    })
  }

  /** Play the first recorded line from `from` on, then the one after it. @param {number} from */
  function step(from) {
    const index = lines[lang].findIndex((line, i) => i >= from && urlOf(line))
    if (index < 0) {
      stop()
      select(0)
      status.textContent = from > 0 ? 'Кінець списку.' : 'Для цієї мови ще немає записів.'
      return
    }
    run = 'playing'
    drawControls()
    select(index)
    rows[index].scrollIntoView({ block: 'center' })
    status.textContent = `${index + 1} з ${lines[lang].length}`
    play(urlOf(lines[lang][index]), () => {
      timer = setTimeout(() => step(index + 1), GAP_MS)
    })
  }

  function togglePause() {
    if (run === 'playing') {
      run = 'paused'
      clearTimeout(timer)
      sound?.pause()
      drawControls()
    } else if (run === 'paused') {
      // Paused in the breath between two lines: go on with the next one.
      if (!sound || sound.ended) return step(selected + 1)
      run = 'playing'
      drawControls()
      void sound.play().catch(() => step(selected + 1))
    }
  }

  // ── rows ────────────────────────────────────────────────────────────
  /** @param {number} index */
  function select(index) {
    delete rows[selected]?.dataset.current
    selected = index
    if (rows[index]) rows[index].dataset.current = ''
  }

  function saveMarks() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(marks))
    } catch {
      status.textContent = 'Позначки не зберігаються: сховище браузера недоступне.'
    }
  }

  function flagged() {
    return LANG_IDS.flatMap((id) => lines[id]).filter((line) => marks[keyOf(line)]?.flag)
  }

  function drawCopy() {
    copy.textContent = `Скопіювати позначені (${flagged().length})`
  }

  /** @param {SpokenLine} line @param {number} index */
  function row(line, index) {
    const state = stateOf(line)
    const mark = marks[keyOf(line)] ?? {}
    const url = urlOf(line)

    const playButton = h('button', {
      class: 'voice__play',
      text: '▶',
      attrs: { type: 'button', 'aria-label': `Відтворити: ${line.text}`, disabled: !url },
    })
    const text = h(
      'button',
      { class: 'voice__text', attrs: { type: 'button' } },
      h('span', { class: 'voice__sentence', text: line.text, attrs: { lang: line.lang } }),
    )
    const flag = h('input', { attrs: { type: 'checkbox', checked: !!mark.flag } })
    const note = h('input', {
      class: 'voice__note',
      attrs: {
        type: 'text',
        value: mark.note ?? '',
        maxlength: 120,
        placeholder: 'наголос, тон, обрізано…',
        'aria-label': `Що не так: ${line.text}`,
      },
    })

    function keep() {
      const next = { flag: flag.checked, note: note.value }
      if (next.flag || next.note) marks[keyOf(line)] = next
      else delete marks[keyOf(line)]
      saveMarks()
      drawCopy()
    }
    flag.addEventListener('change', keep)
    note.addEventListener('input', () => {
      // Somebody who writes down what is wrong wants the line redone.
      if (note.value) flag.checked = true
      keep()
    })

    rowOffs.push(
      onTap(playButton, () => {
        if (!url) return
        stop()
        select(index)
        status.textContent = ''
        play(url, () => {})
      }),
      onTap(text, () => {
        if (run === 'playing') return step(index)
        stop()
        select(index)
      }),
    )

    return h(
      'li',
      { class: 'voice__row', data: { state } },
      playButton,
      h(
        'div',
        { class: 'voice__body' },
        text,
        h(
          'p',
          { class: 'voice__meta' },
          h('span', { text: TONES[line.tone] }),
          h('span', { class: 'voice__state', text: STATES[state] }),
          h('code', { class: 'voice__id', text: line.id }),
        ),
      ),
      h('div', { class: 'voice__review' }, h('label', { class: 'voice__flag' }, flag, 'переробити'), note),
    )
  }

  /** @param {Lang} next */
  function showLang(next) {
    stop()
    lang = next
    selected = 0
    status.textContent = ''
    rowOffs.forEach((off) => off())
    rowOffs = []
    rows = lines[lang].map(row)
    list.replaceChildren(...rows)
    select(0)
    LANG_IDS.forEach((id, i) => {
      const recorded = lines[id].filter((line) => urlOf(line)).length
      tabs[i].textContent = `${NAMES[id]} ${recorded} / ${lines[id].length}`
      tabs[i].setAttribute('aria-pressed', String(id === lang))
    })
    page.scrollTop = 0
  }

  async function copyFlagged() {
    const text = flagged()
      .map((line) => {
        const note = marks[keyOf(line)]?.note?.trim()
        return `${line.lang} ${line.id} «${line.text}»${note ? `: ${note}` : ''}`
      })
      .join('\n')
    if (!text) {
      output.hidden = true
      status.textContent = 'Нічого не позначено.'
      return
    }
    output.value = text
    output.hidden = false
    try {
      await navigator.clipboard.writeText(text)
      status.textContent = 'Скопійовано. Вставте в чат.'
    } catch {
      // No clipboard on a page served over plain http, as on a phone in the home network.
      output.select()
      status.textContent = 'Не вдалося скопіювати: виділіть текст нижче вручну.'
    }
  }

  // ── the page ────────────────────────────────────────────────────────
  const page = h(
    'div',
    { class: 'dev voice' },
    h(
      'header',
      { class: 'voice__head' },
      h('div', { class: 'voice__title' }, h('h1', { text: 'Озвучка' }), h('a', { text: '← dev', attrs: { href: '#/dev' } })),
      h('div', { class: 'voice__bar', attrs: { role: 'group', 'aria-label': 'Мова' } }, ...tabs),
      h('div', { class: 'voice__bar' }, playAll, pause, stopButton, copy),
      status,
    ),
    output,
    list,
  )
  // The app forbids selecting and long-press menus for the child; this page is for an adult.
  for (const type of ['selectstart', 'contextmenu']) page.addEventListener(type, (event) => event.stopPropagation())

  root.replaceChildren(page)
  showLang(lang)
  drawCopy()

  return () => {
    stop()
    for (const off of [...fixedOffs, ...rowOffs]) off()
    page.remove()
  }
}
