import { readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { LANG_IDS } from '../../src/engine/i18n.js'
import { combos, contents, lessons, lessonsOf, mechanics, problems, themes } from '../../src/engine/registry.js'
import { STRINGS } from '../../src/strings.js'
import { TOPICS } from '../../src/topics.js'

/*
 * The promises every part of the kit makes, checked for every part there is.
 * A new theme, mechanic, content set or lesson is covered the moment its file exists.
 */

/** @param {unknown} phrase @param {string} where */
function expectPhrase(phrase, where) {
  for (const lang of LANG_IDS) {
    const text = /** @type {Record<string, unknown> | undefined} */ (phrase)?.[lang]
    expect(typeof text === 'string' && text.trim().length > 0, `${where}.${lang}`).toBe(true)
  }
}

/** @param {unknown} value @param {string} where */
function expectSvg(value, where) {
  expect(typeof value === 'string' && value.includes('<svg'), where).toBe(true)
}

describe('catalogue', () => {
  it('has no problems', () => {
    expect(problems).toEqual([])
  })

  it('found every lesson file', () => {
    const files = readdirSync(new URL('../../src/lessons', import.meta.url)).filter((name) => name.endsWith('.js'))
    expect([...lessons.keys()].sort()).toEqual(files.map((name) => name.replace(/\.js$/, '')).sort())
  })

  it('shows every lesson in some topic', () => {
    const shown = TOPICS.flatMap((topic) => lessonsOf(topic.id).map((lesson) => lesson.id))
    expect(shown.sort()).toEqual([...lessons.keys()].sort())
    for (const topic of TOPICS) expect(STRINGS[topic.title], `topic ${topic.id}`).toBeDefined()
  })

  it('lists the combinations for the showcase', () => {
    expect(combos().length).toBeGreaterThanOrEqual(lessons.size)
  })
})

describe.each([...themes.values()])('theme $id', (theme) => {
  it('animates the four moments every lesson has', () => {
    for (const moment of /** @type {const} */ (['correct', 'wrong', 'progress', 'win'])) {
      expect(typeof theme.timelines[moment], moment).toBe('function')
    }
  })

  it('speaks three languages', () => {
    for (const key of /** @type {const} */ (['intro', 'groupDone', 'win'])) {
      expectPhrase(theme.phrases[key], `${theme.id}.phrases.${key}`)
    }
  })

  it('has a menu picture and something to count', () => {
    expect(typeof theme.cover === 'string' && theme.cover.length > 0).toBe(true)
    expectSvg(theme.countable.icon, 'countable.icon')
    expectSvg(theme.countable.collector, 'countable.collector')
    expect(typeof theme.build).toBe('function')
  })
})

describe.each([...contents.values()])('content $id', (content) => {
  it('names every item in three languages and shows something for it', () => {
    expect(content.items.length).toBeGreaterThan(1)
    for (const item of content.items) {
      expectPhrase(item.names, `${content.id}[${item.id}].names`)
      expect(item.glyph.length, `${content.id}[${item.id}].glyph`).toBeGreaterThan(0)
    }
  })

  it('has unique ids, and its look-alike groups point at real items', () => {
    const ids = content.items.map((item) => String(item.id))
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of content.confusables.flat()) expect(ids).toContain(String(id))
  })

  it('gives every item a quantity when it claims to be countable', () => {
    if (!content.countable) return
    for (const item of content.items) expect(typeof item.value, `${content.id}[${item.id}].value`).toBe('number')
  })
})

describe.each([...mechanics.values()])('mechanic $id', (mechanic) => {
  it('can say what it supports and can run', () => {
    expect(typeof mechanic.supports).toBe('function')
    expect(typeof mechanic.run).toBe('function')
    expect(typeof mechanic.defaults).toBe('object')
  })
})

describe.each([...lessons.values()])('lesson $id', (lesson) => {
  it('has a title in three languages and at least one level', () => {
    expectPhrase(lesson.title, `${lesson.id}.title`)
    expect(lesson.levels.length).toBeGreaterThan(0)
  })

  it('tells a parent in three languages what each level is', () => {
    expect(lesson.levelNotes.length).toBe(lesson.levels.length)
    lesson.levelNotes.forEach((note, index) => expectPhrase(note, `${lesson.id}.levels[${index}].note`))
  })

  it('asks only for items its content has', () => {
    const content = contents.get(lesson.content)
    const ids = content?.items.map((item) => String(item.id)) ?? []
    for (const level of lesson.levels) {
      for (const id of level.pool ?? []) expect(ids, `${lesson.id} pool`).toContain(String(id))
    }
  })
})
