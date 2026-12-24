/**
 * Every sentence the game can say: the list the recordings are made from and checked against.
 *
 * In this order: the spoken phrases of `STRINGS` (a sentence with a changing word once for every
 * item name it is said with), the three phrases of every theme, the name of every figure, and every
 * item name on its own.
 */
import { LANG_IDS } from '../engine/i18n.js'
import { contents, mechanics, themes } from '../engine/registry.js'
import { sentenceId, splitSentences } from '../engine/sentences.js'
import { SPOKEN, STRINGS } from '../strings.js'
import { figures } from './figures.js'
import { canTeach } from './pairing.js'

/** @typedef {import('./types.js').Lang} Lang */
/** @typedef {import('./types.js').Phrase} Phrase */
/** @typedef {import('../strings.js').Tone} Tone */
/** @typedef {{ id: string, lang: Lang, text: string, tone: Tone, from: string[] }} SpokenLine */

/**
 * What the list is made from. Each part is asked only for what is read here, so a test can make one up.
 * @typedef {object} Sources
 * @property {Record<string, Record<Lang, string | string[]>>} strings
 * @property {Record<string, Tone>} spoken keys of `strings` that are said aloud, with their tone
 * @property {{ id: string, long?: boolean, items: { id?: string | number, names: Phrase }[] }[]} contents
 *   a `long` set is said only in the sentences of the mechanics that can teach it
 * @property {{ id: string, phrases: { intro: Phrase, groupDone: Phrase, win: Phrase } }[]} themes
 * @property {{ id: string, long?: boolean, speaks?: string[], supports: (content: any) => boolean }[]} [mechanics]
 *   they decide which sentences a `long` content set is said in; a short set does not ask them
 * @property {{ id: string, names: Phrase }[]} [figures] each is called out by its name when it is finished
 */

const PLACEHOLDER = /\{\w+\}/g
const THEME_TONES = /** @type {const} */ ({ intro: 'invite', groupDone: 'cheer', win: 'cheer' })

/**
 * @param {Sources} sources
 * @param {Lang} lang
 * @returns {SpokenLine[]}
 */
function linesOf({ strings, spoken, contents, themes, mechanics = [], figures = [] }, lang) {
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

  // Short sets first: a long one often begins with the items of a short one (the first ten numbers),
  // and so it adds its own lines after theirs and never moves a line that is already recorded.
  const sets = [...contents.filter((content) => !content.long), ...contents.filter((content) => content.long)].map(
    (content) => {
      // `canTeach` is written for whole parts and reads only what `Sources` asks for.
      const teachers = content.long
        ? mechanics.filter((mechanic) => canTeach(/** @type {any} */ (mechanic), /** @type {any} */ (content)))
        : []
      return {
        /**
         * Is this phrase ever said with a name of the set? With a short set any phrase may be. A long
         * one would cost a recording per item for sentences nobody says with it, so only the phrases
         * of the mechanics that can teach it count; one that does not list what it speaks may say any.
         * @param {string} key
         */
        says: (key) =>
          !content.long || teachers.some((mechanic) => !mechanic.speaks || mechanic.speaks.includes(key)),
        names: content.items.map((item, index) => ({
          text: item.names[lang].trim(),
          from: `${content.id}.${item.id ?? item.names.en ?? index}`,
        })),
      }
    },
  )
  /** The names that are put into a phrase. @param {string} key */
  const namesFor = (key) => sets.filter((set) => set.says(key)).flatMap((set) => set.names)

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
        else for (const name of namesFor(key)) add(sentence.replace(slot, () => name.text), tone, key)
      }
    }
  }

  for (const theme of themes) {
    for (const [moment, tone] of /** @type {[keyof typeof THEME_TONES, Tone][]} */ (Object.entries(THEME_TONES))) {
      for (const sentence of splitSentences(theme.phrases[moment][lang])) add(sentence, tone, `${theme.id}.${moment}`)
    }
  }

  // A finished figure is called out by its name, which is one recording: one whole sentence.
  for (const figure of figures) {
    const name = figure.names[lang]
    const sentences = splitSentences(name ?? '')
    if (sentences.length !== 1) {
      throw new Error(`Figure "${figure.id}" (${lang}): a name is one sentence, got "${name}"`)
    }
    add(sentences[0], 'cheer', `figure.${figure.id}`)
  }

  for (const set of sets) for (const name of set.names) add(name.text, 'count', name.from)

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

/** What the real game is made of. */
export function gameSources() {
  return {
    strings: /** @type {Sources['strings']} */ (/** @type {unknown} */ (STRINGS)),
    spoken: SPOKEN,
    contents: [...contents.values()],
    themes: [...themes.values()],
    mechanics: [...mechanics.values()],
    figures: [...figures.values()],
  }
}

/** Every sentence of the real game. */
export function gameLines() {
  return spokenLines(gameSources())
}
