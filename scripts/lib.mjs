// Shared by the generators.
import { existsSync, readdirSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

export const root = fileURLToPath(new URL('..', import.meta.url))

/** @param {string} path relative to the project root */
export const at = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url))

/** Print a message and stop. @param {string} message @returns {never} */
export function fail(message) {
  console.error(`\n  ${message}\n`)
  process.exit(1)
}

/**
 * `--name value` pairs and the first bare word.
 * @param {string[]} argv
 * @returns {{ id: string | undefined, options: Record<string, string> }}
 */
export function parseArgs(argv) {
  /** @type {Record<string, string>} */
  const options = {}
  /** @type {string | undefined} */
  let id
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg.startsWith('--')) options[arg.slice(2)] = argv[++i] ?? ''
    else id ??= arg
  }
  return { id, options }
}

/** Ids are lowercase words joined by hyphens: they become file names, CSS classes and URLs. */
export const isId = (/** @type {string | undefined} */ value) => !!value && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(value)

/** Names of what already exists in the kit. */
export function catalogue() {
  /** @param {string} dir */
  const files = (dir) =>
    readdirSync(at(dir))
      .filter((name) => name.endsWith('.js'))
      .map((name) => name.replace(/\.js$/, ''))
  return {
    mechanics: files('src/kit/mechanics'),
    contents: files('src/kit/content'),
    lessons: files('src/lessons'),
    themes: readdirSync(at('src/kit/themes')).filter((name) => existsSync(at(`src/kit/themes/${name}/theme.js`))),
  }
}

/**
 * Read a template and fill its `__NAME__` slots.
 * @param {string} name file in scripts/templates
 * @param {Record<string, string | number>} values
 */
export async function render(name, values) {
  let text = await readFile(at(`scripts/templates/${name}`), 'utf8')
  for (const [key, value] of Object.entries(values)) text = text.replaceAll(`__${key}__`, String(value))
  return text
}
