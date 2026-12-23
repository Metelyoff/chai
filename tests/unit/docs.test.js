import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { lessons, mechanics, themes } from '../../src/engine/registry.js'

/*
 * Keeps the documentation honest: it may not point at files, commands or headings that are not
 * there, and it has to describe every lesson, mechanic and theme that exists.
 * When this fails after a change to the app, the fix is in README.md or docs/, not here.
 */

const root = fileURLToPath(new URL('../..', import.meta.url))
const docsDir = join(root, 'docs')
const pages = [
  'README.md',
  ...(existsSync(docsDir) ? readdirSync(docsDir) : []).filter((name) => name.endsWith('.md')).map((name) => `docs/${name}`),
]

/** @param {string} page path from the project root @returns {string} empty when the file is missing */
const read = (page) => (existsSync(join(root, page)) ? readFileSync(join(root, page), 'utf8') : '')

/** The text without fenced code blocks: examples there may name files that do not exist yet. @param {string} text */
const prose = (text) => text.replace(/^```[\s\S]*?^```/gm, '')

/** The anchor GitHub gives a heading. @param {string} heading */
const slug = (heading) =>
  heading
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .replace(/\s/g, '-')

/** @param {string} text */
const anchorsOf = (text) => [...prose(text).matchAll(/^#{1,6}\s+(.+)$/gm)].map((match) => slug(match[1]))

/** Folders whose files the documentation may name in backticks; such a path has to exist. */
const CHECKED = ['src/', 'tests/', 'scripts/', 'docs/', 'public/', '.claude/skills/', '.github/']

describe('documentation', () => {
  it('has its entry page, the guide for parents and the kit reference', () => {
    for (const page of ['README.md', 'docs/parents-guide.md', 'docs/kit-reference.md']) {
      expect(existsSync(join(root, page)), `${page} is missing`).toBe(true)
    }
  })

  it('links only to files and headings that exist', () => {
    /** @type {string[]} */
    const broken = []
    for (const page of pages) {
      for (const match of prose(read(page)).matchAll(/!?\[[^\]]*\]\(([^)\s]+)\)/g)) {
        const target = match[1]
        if (/^(https?:|mailto:)/.test(target)) continue
        const [file, anchor] = target.split('#')
        const path = file ? join(dirname(page), file) : page
        if (!existsSync(join(root, path))) broken.push(`${page}: link to "${target}", but ${path} does not exist`)
        else if (anchor && path.endsWith('.md') && !anchorsOf(read(path)).includes(anchor)) {
          broken.push(`${page}: link to "${target}", but ${path} has no heading for #${anchor}`)
        }
      }
    }
    expect(broken).toEqual([])
  })

  it('names only source files that exist', () => {
    /** @type {string[]} */
    const missing = []
    for (const page of pages) {
      for (const match of prose(read(page)).matchAll(/`([^`\n]+)`/g)) {
        const path = match[1].replace(/:\d+$/, '')
        // `<id>`, `*` and `{a,b}` mark a pattern, not one file.
        if (!CHECKED.some((prefix) => path.startsWith(prefix)) || /[<*{\s]/.test(path)) continue
        if (!existsSync(join(root, path))) missing.push(`${page}: names \`${path}\`, which does not exist`)
      }
    }
    expect(missing).toEqual([])
  })

  it('names only npm scripts that exist', () => {
    const { scripts } = JSON.parse(read('package.json'))
    /** @type {string[]} */
    const unknown = []
    // CLAUDE.md repeats the table of commands, so it is held to the same rule.
    for (const page of [...pages, 'CLAUDE.md']) {
      for (const match of read(page).matchAll(/npm run ([a-z][a-z0-9:-]*)/g)) {
        if (!(match[1] in scripts)) unknown.push(`${page}: "npm run ${match[1]}" is not a script in package.json`)
      }
    }
    expect(unknown).toEqual([])
  })

  it('describes every lesson where a parent and a visitor will look', () => {
    /** @type {string[]} */
    const undescribed = []
    for (const page of ['README.md', 'docs/parents-guide.md']) {
      const text = read(page)
      for (const lesson of lessons.values()) {
        if (!text.includes(lesson.title.en)) undescribed.push(`lesson "${lesson.title.en}" is not described in ${page}`)
      }
    }
    expect(undescribed).toEqual([])
  })

  it('lists every mechanic and theme in the kit reference', () => {
    const text = read('docs/kit-reference.md')
    /** @type {string[]} */
    const unlisted = []
    for (const id of mechanics.keys()) {
      if (!text.includes(`\`${id}\``)) unlisted.push(`mechanic "${id}" is not in docs/kit-reference.md`)
    }
    for (const id of themes.keys()) {
      if (!text.includes(`\`${id}\``)) unlisted.push(`theme "${id}" is not in docs/kit-reference.md`)
    }
    expect(unlisted).toEqual([])
  })
})
