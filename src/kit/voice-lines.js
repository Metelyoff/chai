/**
 * Every sentence the game can say: the list the recordings are made from and checked against.
 */
import { LANG_IDS } from '../engine/i18n.js'
import { contents, themes } from '../engine/registry.js'
import { sentenceId, splitSentences } from '../engine/sentences.js'
import { SPOKEN, STRINGS } from '../strings.js'

/** @typedef {import('./types.js').Lang} Lang */
/** @typedef {import('./types.js').Phrase} Phrase */
/** @typedef {import('../strings.js').Tone} Tone */
/** @typedef {{ id: string, lang: Lang, text: string, tone: Tone, from: string[] }} SpokenLine */

/**
 * @typedef {object} Sources
 * @property {Record<string, Record<Lang, string | string[]>>} strings
 * @property {Record<string, Tone>} spoken keys of `strings` that are said aloud, with their tone
 * @property {{ id: string, items: { id?: string | number, names: Phrase }[] }[]} contents
 * @property {{ id: string, phrases: { intro: Phrase, groupDone: Phrase, win: Phrase } }[]} themes
 */

const PLACEHOLDER = /\{\w+\}/g
const THEME_TONES = /** @type {const} */ ({ intro: 'invite', groupDone: 'cheer', win: 'cheer' })

/**
 * @param {Sources} sources
 * @param {Lang} lang
 * @returns {SpokenLine[]}
 */
function linesOf({ strings, spoken, contents, themes }, lang) {
  /** @type {Map<string, SpokenLine>} */
  const lines = new Map()

  /** @param {string} text @param {Tone} tone @param {string} from */
  function add(text, tone, from) {
    const line = lines.get(text)
    if (!line) {
      lines.set(text, { id: sentenceId(text), lang, text, tone, from: [from] })
      return
    }
    if (line.tone !== tone) {
      throw new Error(`"${text}" (${lang}) has two tones: ${line.tone} (${line.from[0]}) and ${tone} (${from})`)
    }
    if (!line.from.includes(from)) line.from.push(from)
  }

  const names = contents.flatMap((content) =>
    content.items.map((item, index) => ({
      text: item.names[lang].trim(),
      from: `${content.id}.${item.id ?? item.names.en ?? index}`,
    })),
  )

  for (const [key, tone] of Object.entries(spoken)) {
    const phrase = strings[key]?.[lang]
    if (phrase === undefined) throw new Error(`Spoken phrase "${key}" has no text for ${lang}`)
    for (const template of [phrase].flat()) {
      for (const sentence of splitSentences(template)) {
        const slots = sentence.match(PLACEHOLDER) ?? []
        if (slots.length > 1) {
          throw new Error(`Phrase "${key}" (${lang}): one changing word per sentence, got "${sentence}"`)
        }
        const [slot] = slots
        if (!slot) add(sentence, tone, key)
        else for (const name of names) add(sentence.replace(slot, () => name.text), tone, key)
      }
    }
  }

  for (const theme of themes) {
    for (const [moment, tone] of /** @type {[keyof typeof THEME_TONES, Tone][]} */ (Object.entries(THEME_TONES))) {
      for (const sentence of splitSentences(theme.phrases[moment][lang])) add(sentence, tone, `${theme.id}.${moment}`)
    }
  }

  for (const name of names) add(name.text, 'count', name.from)

  return [...lines.values()]
}

/**
 * Pure: every sentence that can be spoken, per language, without duplicates.
 * @param {Sources} sources
 * @returns {Record<Lang, SpokenLine[]>}
 */
export function spokenLines(sources) {
  return /** @type {Record<Lang, SpokenLine[]>} */ (
    Object.fromEntries(LANG_IDS.map((lang) => [lang, linesOf(sources, lang)]))
  )
}

/** The same for the real game. */
export function gameLines() {
  return spokenLines({
    strings: /** @type {Sources['strings']} */ (/** @type {unknown} */ (STRINGS)),
    spoken: SPOKEN,
    contents: [...contents.values()],
    themes: [...themes.values()],
  })
}
