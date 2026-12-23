import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { LANG_IDS } from '../../src/engine/i18n.js'
import { gameLines } from '../../src/kit/voice-lines.js'

/*
 * Every sentence the game can say has its recording, and there is no recording of anything else.
 * Red means: record what is listed (`npm run voice -- --todo`), then `npm run voice -- --ingest`.
 */

const lines = gameLines()

/** @param {string} lang */
function published(lang) {
  const dir = fileURLToPath(new URL(`../../src/assets/audio/${lang}/`, import.meta.url))
  const manifest = `${dir}lines.json`
  return {
    clips: existsSync(dir)
      ? readdirSync(dir)
          // An empty file is a download that broke off, not a recording.
          .filter((name) => name.endsWith('.mp3') && statSync(dir + name).size > 0)
          .map((name) => name.slice(0, -4))
      : [],
    /** @type {Record<string, { text?: string }>} */
    entries: existsSync(manifest) ? JSON.parse(readFileSync(manifest, 'utf8')) : {},
  }
}

/** @param {string} title @param {string[]} items */
const report = (title, items) =>
  `${items.length} ${title}:\n${items.slice(0, 8).join('\n')}${items.length > 8 ? '\n…' : ''}`

describe.each(LANG_IDS)('recordings: %s', (lang) => {
  const { clips, entries } = published(lang)

  it('has a clip and a matching lines.json entry for every sentence', () => {
    const missing = lines[lang].flatMap(({ id, text }) => {
      const problems = [
        !clips.includes(id) && 'no mp3',
        !entries[id] ? 'no entry in lines.json' : entries[id].text !== text && `lines.json says «${entries[id].text}»`,
      ].filter(Boolean)
      return problems.length > 0 ? [`  ${id} «${text}»: ${problems.join(', ')}`] : []
    })
    expect(missing.length, report(`of ${lines[lang].length} sentences are not recorded (${lang})`, missing)).toBe(0)
  })

  it('has no clip or entry that belongs to no sentence', () => {
    const ids = new Set(lines[lang].map((line) => line.id))
    const stray = [
      ...clips.filter((id) => !ids.has(id)).map((id) => `  ${id}.mp3`),
      ...Object.keys(entries)
        .filter((id) => !ids.has(id))
        .map((id) => `  lines.json: ${id}`),
    ]
    expect(stray.length, report(`leftovers in src/assets/audio/${lang}`, stray)).toBe(0)
  })
})
