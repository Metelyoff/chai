import { LANG_IDS } from '../engine/i18n.js'

/**
 * Declare a lesson. A lesson is a short config: which mechanic, which theme, which content,
 * and what each level changes.
 *
 * ```js
 * export default defineLesson({
 *   id: 'numbers-lock', topic: 'numbers',
 *   title: { uk: 'Замок від скарбу', en: 'Treasure lock', cs: 'Zámek od pokladu' },
 *   mechanic: 'choose', theme: 'pirate', content: 'numbers',
 *   levels: [
 *     { note: { uk: 'Клавіші на місцях', en: 'Keys in place', cs: 'Klávesy na místě' }, shuffle: false },
 *     { note: { uk: 'Перемішані', en: 'Shuffled', cs: 'Zamíchané' }, shuffle: true },
 *   ],
 * })
 * ```
 *
 * Every level carries a `note`: one short sentence that tells a parent what the level is. It is
 * taken out of the level here and returned as `levelNotes`, so `levels` holds only what the
 * mechanic reads.
 *
 * Mistakes in the config fail here, at start-up, with a message that names the lesson.
 *
 * @param {import('./types.js').LessonConfig} config
 * @returns {import('./types.js').Lesson}
 */
export function defineLesson(config) {
  const where = `Lesson "${config?.id ?? '?'}"`
  for (const key of /** @type {const} */ (['id', 'topic', 'mechanic', 'theme', 'content'])) {
    if (typeof config[key] !== 'string' || !config[key]) throw new Error(`${where}: "${key}" is missing`)
  }
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(config.id)) {
    throw new Error(`${where}: id must be lowercase words joined by hyphens`)
  }
  for (const lang of LANG_IDS) {
    if (!config.title?.[lang]?.trim()) throw new Error(`${where}: title.${lang} is missing`)
  }
  if (!Array.isArray(config.levels) || config.levels.length === 0) {
    throw new Error(`${where}: needs at least one level`)
  }
  /** @type {import('./types.js').Phrase[]} */
  const levelNotes = []
  const levels = config.levels.map(({ note, ...settings }, index) => {
    for (const lang of LANG_IDS) {
      if (!note?.[lang]?.trim()) throw new Error(`${where}: levels[${index}].note.${lang} is missing`)
    }
    levelNotes.push(Object.freeze({ ...note }))
    return Object.freeze(settings)
  })
  return Object.freeze({ ...config, levels, levelNotes: Object.freeze(levelNotes) })
}
