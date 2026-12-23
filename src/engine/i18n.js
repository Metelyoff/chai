/** @typedef {'uk' | 'en' | 'cs'} Lang */
/** @typedef {Record<Lang, string>} Phrase */
/** @typedef {Record<Lang, string | string[]>} PhraseOrList */
/** @typedef {{ key?: string, text: string }} Part a piece of a spoken phrase; `key` names its recording */

/** @param {string} text @param {string} key @returns {Part} */
const fixedPart = (text, key) => (/\p{L}/u.test(text) ? { key, text } : { text })

/**
 * Cut a phrase into the pieces a recording would be made of: the fixed words and the changing ones.
 * "Знайди число {name}" with name = { key: 'numbers-7', text: 'сім' } becomes
 * [{ key: 'find-0', text: 'Знайди число ' }, { key: 'numbers-7', text: 'сім' }].
 *
 * @param {string} key name of the phrase, used for the keys of its fixed pieces
 * @param {string} template
 * @param {Record<string, string | number | Part>} [vars]
 * @returns {Part[]}
 */
export function toParts(key, template, vars = {}) {
  /** @type {Part[]} */
  const parts = []
  let cursor = 0
  let index = 0
  for (const match of template.matchAll(/\{(\w+)\}/g)) {
    const before = template.slice(cursor, match.index)
    if (before) parts.push(fixedPart(before, `${key}-${index++}`))
    const value = vars[match[1]]
    if (value !== undefined) parts.push(typeof value === 'object' ? value : { text: String(value) })
    cursor = match.index + match[0].length
  }
  const rest = template.slice(cursor)
  if (rest) parts.push(fixedPart(rest, `${key}-${index}`))
  return parts
}

/**
 * `tags` are tried in order when looking for a voice; `flag` is a circle-flags icon name.
 * @type {readonly { id: Lang, tags: readonly string[], flag: string, name: string }[]}
 */
export const LANGS = [
  { id: 'uk', tags: ['uk-UA'], flag: 'ua', name: 'Українська' },
  { id: 'en', tags: ['en-GB', 'en-US'], flag: 'gb', name: 'English' },
  { id: 'cs', tags: ['cs-CZ'], flag: 'cz', name: 'Čeština' },
]

/** @type {readonly Lang[]} */
export const LANG_IDS = LANGS.map((lang) => lang.id)

/** @param {unknown} value @returns {value is Lang} */
export const isLang = (value) => LANG_IDS.includes(/** @type {Lang} */ (value))

/**
 * @param {string} template
 * @param {Record<string, string | number>} [vars]
 */
export function fill(template, vars = {}) {
  return template.replace(/\{(\w+)\}/g, (whole, name) => (name in vars ? String(vars[name]) : whole))
}

/**
 * First device language we support; Ukrainian when none matches.
 * @param {readonly string[]} deviceLanguages
 * @returns {Lang}
 */
export function detectLang(deviceLanguages) {
  for (const tag of deviceLanguages) {
    const short = tag.toLowerCase().split('-')[0]
    if (isLang(short)) return short
  }
  return 'uk'
}

/**
 * @template {Record<string, PhraseOrList>} S
 * @param {{ strings: S, initial: Lang }} options
 */
export function createI18n({ strings, initial }) {
  /** @type {Lang} */
  let lang = initial
  /** @type {Set<(lang: Lang) => void>} */
  const listeners = new Set()

  return {
    get lang() {
      return lang
    },
    /** @param {Lang} next */
    set(next) {
      if (next === lang) return
      lang = next
      for (const listener of listeners) listener(lang)
    },
    /**
     * @param {keyof S & string} key
     * @param {Record<string, string | number>} [vars]
     */
    t(key, vars) {
      const value = strings[key][lang]
      return fill(Array.isArray(value) ? value[0] : value, vars)
    },
    /** Every variant of a phrase, for picking one at random. @param {keyof S & string} key */
    list(key) {
      const value = strings[key][lang]
      return Array.isArray(value) ? value : [value]
    },
    /**
     * A phrase ready for `voice.say`.
     * @param {keyof S & string} key
     * @param {Record<string, string | number | Part>} [vars]
     * @param {number} [variant] which one, for phrases that have several
     */
    parts(key, vars, variant = 0) {
      const value = strings[key][lang]
      const list = Array.isArray(value) ? value : [value]
      const index = variant % list.length
      return toParts(index ? `${key}.${index}` : key, list[index], vars)
    },
    /** A theme's or a lesson's own phrase, ready for `voice.say`. @param {string} key @param {Phrase} phrase */
    phraseParts(key, phrase) {
      return toParts(key, phrase[lang])
    },
    /** @param {Phrase} phrase @param {Record<string, string | number>} [vars] */
    pick(phrase, vars) {
      return fill(phrase[lang], vars)
    },
    /** @param {(lang: Lang) => void} listener @returns {() => void} unsubscribe */
    onChange(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}

/** @typedef {ReturnType<typeof createI18n<typeof import('../strings.js').STRINGS>>} I18n */
