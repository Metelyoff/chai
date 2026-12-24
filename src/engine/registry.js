import { figureProblems } from '../kit/figures.js'
import { canTeach } from '../kit/pairing.js'
import { TOPICS } from '../topics.js'

/** @typedef {import('../kit/types.js').Mechanic} Mechanic */
/** @typedef {import('../kit/types.js').Theme} Theme */
/** @typedef {import('../kit/types.js').Content} Content */
/** @typedef {import('../kit/types.js').Lesson} Lesson */

// Dropping a file into one of these folders is all it takes to register it.
const mechanicFiles = import.meta.glob('../kit/mechanics/*.js', { eager: true, import: 'default' })
const themeFiles = import.meta.glob('../kit/themes/*/theme.js', { eager: true, import: 'default' })
const contentFiles = import.meta.glob('../kit/content/*.js', { eager: true, import: 'default' })
const lessonFiles = import.meta.glob('../lessons/*.js', { eager: true, import: 'default' })

/** What is wrong with the catalogue; empty when all is well. The contract tests assert on it. */
export const problems = /** @type {string[]} */ ([...figureProblems])

/**
 * @template {{ id: string }} T
 * @param {Record<string, unknown>} files
 * @param {(path: string) => string} nameOf the id the file name promises
 * @returns {Map<string, T>}
 */
function collect(files, nameOf) {
  /** @type {Map<string, T>} */
  const map = new Map()
  for (const [path, value] of Object.entries(files)) {
    const entry = /** @type {T | undefined} */ (value)
    const expected = nameOf(path)
    if (!entry || typeof entry.id !== 'string') {
      problems.push(`${path}: has no default export with an id`)
      continue
    }
    if (entry.id !== expected) problems.push(`${path}: id "${entry.id}" must match the file name "${expected}"`)
    map.set(entry.id, entry)
  }
  return map
}

/** @param {string} path */
const fileName = (path) => path.split('/').pop()?.replace(/\.js$/, '') ?? ''
/** @param {string} path */
const folderName = (path) => path.split('/').slice(-2)[0]

/** @type {Map<string, Mechanic>} */
export const mechanics = collect(mechanicFiles, fileName)
/** @type {Map<string, Theme>} */
export const themes = collect(themeFiles, folderName)
/** @type {Map<string, Content>} */
export const contents = collect(contentFiles, fileName)
/** @type {Map<string, Lesson>} */
export const lessons = collect(lessonFiles, fileName)

/**
 * What a mechanic finds wrong with the levels of a lesson, each as "level N: …".
 * @param {readonly Record<string, any>[]} levels as the lesson has them
 * @param {Mechanic} mechanic
 * @param {Content} content
 * @returns {string[]}
 */
export function levelProblems(levels, mechanic, content) {
  return levels.flatMap((level, index) =>
    (mechanic.check?.({ ...mechanic.defaults, ...level }, content) ?? []).map((text) => `level ${index + 1}: ${text}`),
  )
}

for (const lesson of lessons.values()) {
  const where = `Lesson "${lesson.id}"`
  const mechanic = mechanics.get(lesson.mechanic)
  const content = contents.get(lesson.content)
  if (!TOPICS.some((topic) => topic.id === lesson.topic)) problems.push(`${where}: unknown topic "${lesson.topic}"`)
  if (!themes.has(lesson.theme)) problems.push(`${where}: unknown theme "${lesson.theme}"`)
  if (!content) problems.push(`${where}: unknown content "${lesson.content}"`)
  if (!mechanic && !lesson.mount) problems.push(`${where}: unknown mechanic "${lesson.mechanic}"`)
  if (mechanic && content && !canTeach(mechanic, content)) {
    problems.push(`${where}: mechanic "${mechanic.id}" cannot teach content "${content.id}"`)
  } else if (mechanic && content) {
    problems.push(...levelProblems(lesson.levels, mechanic, content).map((text) => `${where}, ${text}`))
  }
}

/** Lessons of a menu section, in menu order. @param {string} topicId */
export function lessonsOf(topicId) {
  return [...lessons.values()]
    .filter((lesson) => lesson.topic === topicId)
    .sort((a, b) => (a.order ?? 100) - (b.order ?? 100) || a.id.localeCompare(b.id))
}

/**
 * The level that is really played: a saved number may point past the levels a lesson has today.
 * @param {readonly unknown[]} levels
 * @param {number} saved
 */
export function clampLevel(levels, saved) {
  return Math.min(levels.length - 1, Math.max(0, saved))
}

/** Every mechanic × theme × content that can work together, for the showcase. */
export function combos() {
  const list = []
  for (const mechanic of mechanics.values()) {
    for (const content of contents.values()) {
      if (!canTeach(mechanic, content)) continue
      for (const theme of themes.values()) {
        const lesson = [...lessons.values()].find(
          (entry) => entry.mechanic === mechanic.id && entry.theme === theme.id && entry.content === content.id,
        )
        list.push({ mechanic, theme, content, lesson })
      }
    }
  }
  return list
}
