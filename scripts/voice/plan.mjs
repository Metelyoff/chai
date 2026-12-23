// The decisions of `scripts/voice.mjs`, without files or processes, so tests can hold them.

/** @typedef {import('../../src/kit/voice-lines.js').SpokenLine} SpokenLine */
/** @typedef {import('../../src/kit/types.js').Lang} Lang */

/**
 * @typedef {object} Config
 * @property {string} model
 * @property {Record<string, { id: string, name: string }>} voices per language
 * @property {Record<string, string>} tones audio tags put before the text, per tone
 * @property {Record<string, Record<string, string>>} say per language: text → what the narrator reads instead
 * @property {string[]} hosts where takes may be downloaded from
 */

/** An entry of lines.json.
 * @typedef {object} Entry
 * @property {string} text
 * @property {string} tone
 * @property {number} ms
 * @property {'elevenlabs' | 'manual'} source
 * @property {string} [voice]
 * @property {string} [model]
 * @property {string} [said]
 * @property {number} [take] the take the clip was made from
 * @property {string} [sha] the fingerprint of the clip as --ingest wrote it
 */

/** The sidecar of a take.
 * @typedef {{ text: string, said: string, voice: string, model: string, savedAt: string }} Take
 */

/**
 * What is on disk for one line.
 * @typedef {object} LineState
 * @property {Partial<Entry>} [entry] its entry in lines.json
 * @property {number} [clipAt] when the published MP3 was written (ms), if there is one
 * @property {Pick<Take, 'said' | 'voice' | 'model' | 'savedAt'>} [take] its latest take
 */

/** The loudness every clip is brought to, and the peak it never passes (dBFS). */
export const TARGET_MEAN_DB = -20
export const PEAK_CEILING_DB = -1.5

/**
 * What the narrator is given to read.
 * @param {Pick<SpokenLine, 'lang' | 'text' | 'tone'>} line
 * @param {Pick<Config, 'tones' | 'say'>} config
 */
export function narration({ lang, text, tone }, config) {
  // A bare name ("сім") becomes a sentence ("Сім."), which is read as a word said on its own.
  const words = config.say[lang]?.[text] ?? text.charAt(0).toLocaleUpperCase(lang) + text.slice(1)
  const stop = /[.!?…]$/.test(words) ? '' : '.'
  const prefix = config.tones[tone]
  return `${prefix ? `${prefix} ` : ''}${words}${stop}`
}

/** What a recording of this line should be made from. @param {SpokenLine} line @param {Config} config */
function wanted(line, config) {
  return { said: narration(line, config), voice: config.voices[line.lang]?.id ?? '', model: config.model }
}

/** @param {string} text */
export const expectedMs = (text) => 300 + 75 * text.length

/** The narrator may have read a tag aloud or cut a word. @param {number} ms @param {string} text */
export function isSuspicious(ms, text) {
  return ms < 0.35 * expectedMs(text) || ms > 2.2 * expectedMs(text)
}

/**
 * `todo`: a take has to be generated; `waiting`: a take is saved and not ingested; `done`: nothing to do.
 * @param {SpokenLine} line
 * @param {LineState} state
 * @param {Config} config
 * @returns {'todo' | 'waiting' | 'done'}
 */
export function classify(line, { entry, clipAt, take }, config) {
  const hasClip = clipAt !== undefined
  // A clip somebody put there by hand: it has no entry yet and no take, or says so itself.
  if (hasClip && (entry?.source === 'manual' || (!entry && !take))) return 'done'
  const want = wanted(line, config)
  /** @param {{ said?: string, voice?: string, model?: string }} made */
  const matches = (made) => made.said === want.said && made.voice === want.voice && made.model === want.model
  const upToDate = hasClip && !!entry && matches(entry)
  const pending = !!take && (!hasClip || !entry || Date.parse(take.savedAt) > clipAt)
  if (pending && (upToDate || matches(take))) return 'waiting'
  return upToDate ? 'done' : 'todo'
}

/**
 * @param {SpokenLine[]} lines
 * @param {(line: SpokenLine) => LineState} stateOf
 * @param {Config} config
 */
export function planTodo(lines, stateOf, config) {
  /** @type {{ lang: Lang, id: string, text: string, tone: string, said: string, voice: string, model: string }[]} */
  const todo = []
  /** @type {SpokenLine[]} */
  const waiting = []
  for (const line of lines) {
    const status = classify(line, stateOf(line), config)
    if (status === 'waiting') waiting.push(line)
    if (status === 'todo') {
      const { lang, id, text, tone } = line
      todo.push({ lang, id, text, tone, ...wanted(line, config) })
    }
  }
  return { todo, waiting }
}

/**
 * What --ingest does with one sentence. A clip that is not the one --ingest made itself (no record,
 * marked manual, or another fingerprint) was put there by a person: it has no take to come back
 * from, so it is never written over.
 *
 * @param {object} state
 * @param {string} [state.clipSha] the fingerprint of the published clip, if there is one
 * @param {Partial<Entry>} [state.entry] its entry in lines.json
 * @param {number} [state.take] the number of its latest take
 * @returns {'master' | 'keep' | 'manual' | 'none'}
 */
export function ingestStep({ clipSha, entry, take }) {
  if (clipSha === undefined) return take === undefined ? 'none' : 'master'
  if (!entry || entry.source === 'manual' || (entry.sha !== undefined && entry.sha !== clipSha)) return 'manual'
  return take !== undefined && entry.take !== take ? 'master' : 'keep'
}

/** @param {string[]} names @param {RegExp} pattern */
const numbers = (names, pattern) => names.flatMap((name) => pattern.exec(name)?.[1] ?? []).map(Number)

/**
 * The highest take that has both its audio and its sidecar.
 * @param {string[]} names files of one line's take folder
 * @returns {number | undefined}
 */
export function latestTake(names) {
  const complete = numbers(names, /^take-(\d+)\.mp3$/).filter((n) => names.includes(`take-${n}.json`))
  return complete.length > 0 ? Math.max(...complete) : undefined
}

/** @param {string[]} names */
export function nextTake(names) {
  return Math.max(0, ...numbers(names, /^take-(\d+)\.(?:mp3|json)$/)) + 1
}

/**
 * The gain that brings a clip to the common mean level without its peak passing the ceiling.
 * @param {{ mean: number, max: number }} measured dBFS, from ffmpeg's volumedetect
 */
export function gainDb({ mean, max }) {
  return Math.min(TARGET_MEAN_DB - mean, PEAK_CEILING_DB - max)
}

/**
 * The text of lines.json: entries keyed by id in the order of the lines. Written by hand because
 * an object would move ids made only of digits to the front.
 * @param {{ id: string }[]} lines
 * @param {Map<string, object>} entries
 * @returns {string | null} null when there is nothing to keep
 */
export function serializeManifest(lines, entries) {
  const members = lines.flatMap(({ id }) => {
    const entry = entries.get(id)
    if (!entry) return []
    return [`  ${JSON.stringify(id)}: ${JSON.stringify(entry, null, 2).replaceAll('\n', '\n  ')}`]
  })
  return members.length > 0 ? `{\n${members.join(',\n')}\n}\n` : null
}

/**
 * Download links come out of a tool's answer, so only the voice service's own file hosts are fetched.
 * @param {string} url
 * @param {string[]} hosts host names; their subdomains count too
 */
export function isAllowedSource(url, hosts) {
  if (!URL.canParse(url)) return false
  const { protocol, hostname } = new URL(url)
  return protocol === 'https:' && hosts.some((host) => hostname === host || hostname.endsWith(`.${host}`))
}

/**
 * Which sentences to record once more with the same words: the lines the listening page copies,
 * "uk 0d032bbf «Знайди число три»: what is wrong". Only the language and the id are read.
 * @param {string} text
 * @returns {{ lang: string, id: string }[]}
 */
export function parseRedo(text) {
  /** @type {Map<string, { lang: string, id: string }>} */
  const found = new Map()
  for (const [index, line] of text.split('\n').entries()) {
    if (!line.trim()) continue
    const match = /^\s*([a-z]{2})\s+([0-9a-f]{8})(?![0-9a-z])/.exec(line)
    if (!match) throw new Error(`line ${index + 1} does not start with a language and a sentence id: "${line.trim().slice(0, 40)}"`)
    found.set(`${match[1]}/${match[2]}`, { lang: match[1], id: match[2] })
  }
  if (found.size === 0) throw new Error('no sentence is listed')
  return [...found.values()]
}

/** The status tool of the voice service takes this many recordings in one call. */
const MAX_BATCH = 20

/**
 * @typedef {{ name: 'usage' }
 *   | { name: 'todo', json: boolean, lang?: string }
 *   | { name: 'ingest', lang?: string, id?: string }
 *   | { name: 'save', lang: string, id: string, source: string }
 *   | { name: 'save-list', file: string }
 *   | { name: 'batches', size: number, lang?: string, redo?: string }
 *   | { name: 'collect', dir: string }} Command
 */

/**
 * @param {string[]} args
 * @param {string[]} valued options that take a value
 * @param {string[]} flags options that take none
 */
function options(args, valued, flags) {
  /** @type {Record<string, string>} */
  const found = {}
  for (let i = 0; i < args.length; i++) {
    const name = args[i].replace(/^--/, '')
    if (args[i].startsWith('--') && flags.includes(name)) found[name] = 'yes'
    else if (args[i].startsWith('--') && valued.includes(name)) {
      const value = args[++i]
      if (!value || value.startsWith('--')) throw new Error(`--${name} needs a value`)
      found[name] = value
    } else throw new Error(`Unexpected argument "${args[i]}"`)
  }
  return found
}

/**
 * @param {string[]} argv
 * @returns {Command}
 */
export function parseCommand(argv) {
  const [command, ...rest] = argv
  if (command === undefined) return { name: 'usage' }
  if (command === '--todo') {
    const { json, lang } = options(rest, ['lang'], ['json'])
    return { name: 'todo', json: !!json, ...(lang && { lang }) }
  }
  if (command === '--ingest') {
    const { lang, id } = options(rest, ['lang', 'id'], [])
    return { name: 'ingest', ...(lang && { lang }), ...(id && { id }) }
  }
  if (command === '--save') {
    const [lang, id, source] = rest
    if (rest.length !== 3 || !lang || !id || !source) throw new Error('Use: --save <lang> <id> <source>')
    return { name: 'save', lang, id, source }
  }
  if (command === '--save-list') {
    if (rest.length !== 1 || !rest[0]) throw new Error('Use: --save-list <file.json>')
    return { name: 'save-list', file: rest[0] }
  }
  if (command === '--batches') {
    const { lang, size: given, redo } = options(rest, ['lang', 'size', 'redo'], [])
    const size = given === undefined ? MAX_BATCH : Number(given)
    if (!Number.isInteger(size) || size < 1 || size > MAX_BATCH) throw new Error(`--size is a number from 1 to ${MAX_BATCH}`)
    return { name: 'batches', size, ...(lang && { lang }), ...(redo && { redo }) }
  }
  if (command === '--collect') {
    if (rest.length !== 1 || !rest[0] || rest[0].startsWith('--')) throw new Error('Use: --collect <folder>')
    return { name: 'collect', dir: rest[0] }
  }
  throw new Error(`Unknown command "${command}"`)
}
