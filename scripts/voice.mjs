// Recorded voice: which sentences still need a recording, saving takes, making clips of them.
// The narrator itself is a separate tool: nothing here talks to a voice service. `--batches` writes
// the task for a run of that tool and `--collect` reads what the run produced.
//
//   npm run voice -- --todo
//
// Takes live in voice-work/ (not in git); published clips in src/assets/audio/<lang>/.
import { createHash } from 'node:crypto'
import { mkdir, readFile, readdir, rename, rm, stat, writeFile, mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createServer } from 'vite'
import { at, fail, root } from './lib.mjs'
import { master, probe, requireTools, toMp3 } from './voice/audio.mjs'
import {
  ingestStep,
  isAllowedSource,
  isSuspicious,
  latestTake,
  nextTake,
  parseCommand,
  parseRedo,
  planTodo,
  serializeManifest,
} from './voice/plan.mjs'
import {
  RUN_TOOLS,
  TOOL_PREFIX,
  batchPrompt,
  collectRun,
  expectedCredits,
  outstanding,
  splitBatches,
} from './voice/run.mjs'

/** @typedef {import('../src/kit/voice-lines.js').SpokenLine} SpokenLine */
/** @typedef {import('./voice/plan.mjs').Config} Config */
/** @typedef {import('./voice/plan.mjs').Entry} Entry */
/** @typedef {import('./voice/plan.mjs').Take} Take */
/** @typedef {import('./voice/run.mjs').Job} Job */

const CONFIG = 'scripts/voice/config.json'
const MAX_DOWNLOAD = 5 * 1024 * 1024
const MIN_SECONDS = 0.15
const MAX_SECONDS = 30

const usage = `Usage: npm run voice -- <command>

  --todo [--lang uk] [--json]       sentences with no up-to-date recording
  --save <lang> <id> <source>       keep a take: <source> is an https URL or a file
  --save-list <file.json>           the same for [{ "lang", "id", "source" }, …]
  --ingest [--lang uk] [--id <id>]  make the published clips from the latest takes (needs ffmpeg)

  --batches [--lang uk] [--size 20] write the tasks for generating what is to do, and how to run them
  --batches --redo <file>           the same for sentences to record once more with the same words:
                                    <file> holds the lines the listening page (#/dev/voice) copies
  --collect <folder>                save the takes a finished run produced

  Voices, tone tags, pronunciations and download hosts: ${CONFIG}`

/** @param {string} lang */
const audioDir = (lang) => at(`src/assets/audio/${lang}`)
/** @param {string} lang @param {string} id */
const takeDir = (lang, id) => at(`voice-work/raw/${lang}/${id}`)

/** @param {string} path @returns {Promise<string[]>} */
const list = (path) =>
  readdir(path).catch((error) => {
    if (error.code === 'ENOENT') return []
    throw error
  })

/** The game's own list of sentences; its registry needs Vite to be loaded. */
async function loadLines() {
  const server = await createServer({
    root,
    appType: 'custom',
    logLevel: 'silent',
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  })
  try {
    const module = await server.ssrLoadModule('/src/kit/voice-lines.js')
    return /** @type {Record<string, SpokenLine[]>} */ (module.gameLines())
  } finally {
    await server.close()
  }
}

/** @returns {Promise<Config>} */
async function loadConfig() {
  let config
  try {
    config = JSON.parse(await readFile(at(CONFIG), 'utf8'))
  } catch (error) {
    throw new Error(`${CONFIG} cannot be read: ${/** @type {Error} */ (error).message}`)
  }
  for (const key of ['voices', 'tones', 'say']) {
    if (!config[key] || typeof config[key] !== 'object') throw new Error(`${CONFIG}: "${key}" is missing`)
  }
  if (!Array.isArray(config.hosts)) throw new Error(`${CONFIG}: "hosts" is missing`)
  if (typeof config.model !== 'string' || !config.model) throw new Error(`${CONFIG}: "model" is missing`)
  return config
}

/** @param {string} lang @returns {Promise<Record<string, Entry>>} */
async function loadManifest(lang) {
  try {
    return JSON.parse(await readFile(join(audioDir(lang), 'lines.json'), 'utf8'))
  } catch (error) {
    if (/** @type {NodeJS.ErrnoException} */ (error).code === 'ENOENT') return {}
    // Going on would write over it, and with it the record of what is manual.
    throw new Error(`src/assets/audio/${lang}/lines.json cannot be read: ${/** @type {Error} */ (error).message}`)
  }
}

/** @param {string} lang @param {string} id @returns {Promise<{ number: number, file: string, sidecar: Take } | undefined>} */
async function readTake(lang, id) {
  const dir = takeDir(lang, id)
  const number = latestTake(await list(dir))
  if (number === undefined) return undefined
  const sidecar = JSON.parse(await readFile(join(dir, `take-${number}.json`), 'utf8'))
  return { number, file: join(dir, `take-${number}.mp3`), sidecar }
}

/** @param {string} path @returns {Promise<number | undefined>} */
const writtenAt = (path) =>
  stat(path).then(
    (info) => info.mtimeMs,
    () => undefined,
  )

/** @param {Record<string, SpokenLine[]>} lines @param {string | undefined} lang */
function langsOf(lines, lang) {
  if (lang === undefined) return Object.keys(lines)
  if (!Object.hasOwn(lines, lang)) throw new Error(`Unknown language "${lang}". There are: ${Object.keys(lines).join(', ')}`)
  return [lang]
}

// ── --todo ────────────────────────────────────────────────────────────

/**
 * @param {Record<string, SpokenLine[]>} lines
 * @param {Config} config
 * @param {string[]} langs
 */
async function plansFor(lines, config, langs) {
  const plans = []
  for (const id of langs) {
    const manifest = await loadManifest(id)
    /** @type {Map<SpokenLine, import('./voice/plan.mjs').LineState>} */
    const states = new Map()
    for (const line of lines[id]) {
      states.set(line, {
        entry: manifest[line.id],
        clipAt: await writtenAt(join(audioDir(id), `${line.id}.mp3`)),
        take: (await readTake(id, line.id))?.sidecar,
      })
    }
    plans.push({ lang: id, total: lines[id].length, ...planTodo(lines[id], (line) => states.get(line) ?? {}, config) })
  }
  return plans
}

/** @param {{ json: boolean, lang?: string }} command */
async function todo({ json, lang }) {
  const lines = await loadLines()
  const config = await loadConfig()
  const langs = langsOf(lines, lang)
  const plans = await plansFor(lines, config, langs)

  const voiceless = langs.filter((id) => !config.voices[id]?.id)
  const hint =
    voiceless.length > 0 && `No voice chosen for ${voiceless.join(', ')}: set voices.<lang>.id in ${CONFIG}`

  if (json) {
    console.log(JSON.stringify(plans.flatMap((plan) => plan.todo), null, 2))
    if (hint) console.error(hint)
    return
  }
  for (const plan of plans) {
    console.log(`${plan.lang}: ${plan.todo.length} to do, ${plan.waiting.length} saved and not ingested, of ${plan.total}`)
  }
  for (const plan of plans) {
    for (const line of plan.todo) console.log(`${line.lang}  ${line.id}  ${line.tone.padEnd(6)}  ${line.text}`)
  }
  const waiting = plans.flatMap((plan) => plan.waiting)
  if (waiting.length > 0) {
    console.log('\nSaved, waiting for --ingest:')
    for (const line of waiting) console.log(`${line.lang}  ${line.id}  ${line.tone.padEnd(6)}  ${line.text}`)
  }
  if (hint) console.log(`\n${hint}`)
}

// ── --save ────────────────────────────────────────────────────────────

/**
 * Errors never quote the address: download links are signed.
 * @param {string} url
 * @param {string[]} hosts
 */
async function download(url, hosts) {
  if (!isAllowedSource(url, hosts)) throw new Error(`not a file of the voice service (allowed hosts: ${hosts.join(', ')})`)
  /** @type {Buffer[]} */
  const chunks = []
  let size = 0
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(30_000), redirect: 'error' })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    if (!isAllowedSource(response.url, hosts)) throw new Error('redirected to another host')
    if (Number(response.headers.get('content-length')) > MAX_DOWNLOAD) throw new Error('larger than 5 MB')
    for await (const chunk of response.body ?? []) {
      size += chunk.length
      if (size > MAX_DOWNLOAD) throw new Error('larger than 5 MB')
      chunks.push(Buffer.from(chunk))
    }
  } catch (error) {
    const { name, message, cause } = /** @type {Error & { cause?: { code?: string } }} */ (error)
    const reason = name === 'TimeoutError' ? 'no answer in 30 s' : (cause?.code ?? message)
    throw new Error(`download failed: ${reason}`)
  }
  return Buffer.concat(chunks)
}

/** @param {string} source @param {string[]} hosts */
async function fetchSource(source, hosts) {
  if (/^https:\/\//i.test(source)) return download(source, hosts)
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(source)) throw new Error('only https URLs and local files are accepted')
  const path = resolve(source)
  const info = await stat(path).catch(() => undefined)
  if (!info?.isFile()) throw new Error(`no such file: ${source}`)
  return readFile(path)
}

/**
 * @param {Record<string, SpokenLine[]>} lines
 * @param {Config} config
 * @param {{ lang: string, id: string, source: string }} item
 * @param {Pick<Take, 'said' | 'voice' | 'model'>} [made] what the take was made from; without it,
 *   what the settings ask for now (a take somebody keeps by hand)
 */
async function saveTake(lines, config, { lang, id, source }, made) {
  for (const value of [lang, id, source]) {
    if (typeof value !== 'string' || !value) throw new Error('an item needs "lang", "id" and "source"')
  }
  langsOf(lines, lang)
  const line = lines[lang].find((entry) => entry.id === id)
  if (!line) throw new Error(`"${id}" is no sentence of ${lang}: see --todo`)

  const work = await mkdtemp(join(tmpdir(), 'chai-take-'))
  try {
    const received = join(work, 'received')
    await writeFile(received, await fetchSource(source, config.hosts))
    const { codec, seconds } = await probe(received)
    if (seconds < MIN_SECONDS || seconds > MAX_SECONDS) {
      throw new Error(`${seconds.toFixed(2)} s long, a take is ${MIN_SECONDS} to ${MAX_SECONDS} s`)
    }
    let audio = received
    if (codec !== 'mp3') {
      audio = join(work, 'converted.mp3')
      await toMp3(received, audio)
    }

    const dir = takeDir(lang, id)
    await mkdir(dir, { recursive: true })
    const number = nextTake(await list(dir))
    const { said, voice, model } = made ?? planTodo([line], () => ({}), config).todo[0]
    /** @type {Take} */
    const sidecar = { text: line.text, said, voice, model, savedAt: new Date().toISOString() }
    await writeFile(join(dir, `take-${number}.mp3`), await readFile(audio), { flag: 'wx' })
    await writeFile(join(dir, `take-${number}.json`), `${JSON.stringify(sidecar, null, 2)}\n`, { flag: 'wx' })
    console.log(`voice-work/raw/${lang}/${id}/take-${number}.mp3  ${seconds.toFixed(2)} s  «${line.text}»`)
  } finally {
    await rm(work, { recursive: true, force: true })
  }
}

/** @param {string} file */
async function saveList(file) {
  let items
  try {
    items = JSON.parse(await readFile(resolve(file), 'utf8'))
  } catch (error) {
    throw new Error(`${file} cannot be read: ${/** @type {Error} */ (error).message}`)
  }
  if (!Array.isArray(items) || items.length === 0) throw new Error(`${file} must hold a non-empty array`)
  const lines = await loadLines()
  const config = await loadConfig()
  let failed = 0
  for (const [index, item] of items.entries()) {
    try {
      await saveTake(lines, config, item ?? {})
    } catch (error) {
      failed++
      console.error(`item ${index + 1} (${item?.lang} ${item?.id}): ${/** @type {Error} */ (error).message}`)
    }
  }
  console.log(`Saved ${items.length - failed} of ${items.length}${failed > 0 ? `, ${failed} failed` : ''}.`)
  if (failed > 0) process.exitCode = 1
}

// ── --batches, --collect ──────────────────────────────────────────────

/**
 * The batches of one run folder, and which of their takes are already saved.
 * @param {string} folder
 * @returns {Promise<{ name: string, jobs: Job[], saved: string[] }[]>}
 */
async function batchesIn(folder) {
  const names = (await list(folder)).flatMap((name) => /^(batch-\d+)\.items\.json$/.exec(name)?.[1] ?? []).sort()
  const found = []
  for (const name of names) {
    const jobs = JSON.parse(await readFile(join(folder, `${name}.items.json`), 'utf8'))
    let saved = []
    try {
      saved = JSON.parse(await readFile(join(folder, `${name}.done.json`), 'utf8')).saved
    } catch (error) {
      if (/** @type {NodeJS.ErrnoException} */ (error).code !== 'ENOENT') {
        throw new Error(`${name}.done.json cannot be read: ${/** @type {Error} */ (error).message}`)
      }
    }
    found.push({ name, jobs, saved: Array.isArray(saved) ? saved.filter((id) => typeof id === 'string') : [] })
  }
  return found
}

/**
 * Sentences of runs whose takes are not all saved yet. Generating them once more would be paid twice.
 * @returns {Promise<Map<string, string>>} "lang/id" → the folder of the run
 */
async function reserved() {
  /** @type {Map<string, string>} */
  const held = new Map()
  for (const run of await list(at('voice-work/runs'))) {
    const folder = at(`voice-work/runs/${run}`)
    if (!(await stat(folder)).isDirectory()) continue
    for (const batch of await batchesIn(folder)) {
      for (const job of outstanding(batch.jobs, batch.saved)) held.set(`${job.lang}/${job.id}`, `voice-work/runs/${run}`)
    }
  }
  return held
}

/**
 * Sentences somebody listened to and wants recorded again: a new take of the same words.
 * @param {Record<string, SpokenLine[]>} lines
 * @param {Config} config
 * @param {string} file
 * @param {string | undefined} lang
 */
async function redoJobs(lines, config, file, lang) {
  let text
  try {
    text = await readFile(resolve(file), 'utf8')
  } catch (error) {
    throw new Error(`${file} cannot be read: ${/** @type {Error} */ (error).message}`)
  }
  let listed
  try {
    listed = parseRedo(text)
  } catch (error) {
    throw new Error(`${file}: ${/** @type {Error} */ (error).message}`)
  }
  const jobs = []
  for (const item of listed.filter((entry) => lang === undefined || entry.lang === lang)) {
    langsOf(lines, item.lang)
    const line = lines[item.lang].find((entry) => entry.id === item.id)
    if (!line) throw new Error(`${file}: "${item.id}" is no sentence of ${item.lang} (was it reworded since?)`)
    if ((await loadManifest(item.lang))[item.id]?.source === 'manual') {
      // --ingest keeps a clip made by hand, so the new take would be paid for and never used.
      throw new Error(`${file}: the clip of ${item.lang} ${item.id} «${line.text}» was made by hand. Remove the clip first to record it.`)
    }
    jobs.push(planTodo([line], () => ({}), config).todo[0])
  }
  return jobs
}

/** @param {{ lang?: string, size: number, redo?: string }} command */
async function batches({ lang, size, redo }) {
  const lines = await loadLines()
  const config = await loadConfig()
  const langs = langsOf(lines, lang)
  const wanted = redo
    ? await redoJobs(lines, config, redo, lang)
    : (await plansFor(lines, config, langs)).flatMap((plan) => plan.todo)

  const held = await reserved()
  const jobs = wanted.filter((job) => !held.has(`${job.lang}/${job.id}`))
  if (jobs.length < wanted.length) {
    const runs = [...new Set(wanted.flatMap((job) => held.get(`${job.lang}/${job.id}`) ?? []))]
    console.log(`${wanted.length - jobs.length} sentence(s) left out: a run that is not fully collected already has them (${runs.join(', ')}).
Collect that run first. Delete its folder only if it was never run, or its recordings are truly gone.
`)
  }
  if (jobs.length === 0) return console.log('Nothing to record.')

  const groups = splitBatches(jobs, size)
  const stamp = new Date().toISOString().slice(0, 19).replace(/[-:]/g, '').replace('T', '-')
  await mkdir(at('voice-work/runs'), { recursive: true })
  // A folder of its own, also for two calls within one second.
  let dir = `voice-work/runs/${stamp}`
  for (let n = 2; ; n++) {
    try {
      await mkdir(at(dir))
      break
    } catch (error) {
      if (/** @type {NodeJS.ErrnoException} */ (error).code !== 'EEXIST') throw error
      dir = `voice-work/runs/${stamp}-${n}`
    }
  }
  const tools = [...RUN_TOOLS.map((tool) => TOOL_PREFIX + tool), 'Bash(sleep:*)'].join(',')
  const commands = []
  for (const [index, group] of groups.entries()) {
    const file = `${dir}/batch-${String(index + 1).padStart(2, '0')}`
    await writeFile(at(`${file}.items.json`), `${JSON.stringify(group, null, 2)}\n`, { flag: 'wx' })
    await writeFile(at(`${file}.prompt.txt`), batchPrompt(group), { flag: 'wx' })
    console.log(`${file.slice(dir.length + 1)}  ${group[0].lang}  ${String(group.length).padStart(2)} sentences  about ${Math.ceil(expectedCredits(group))} credits`)
    // A second run of a batch is paid again and writes over the links of the first: the command refuses it.
    commands.push(
      `[ -e ${file}.jsonl ] || claude -p --model sonnet --max-turns 200 --allowedTools "${tools}" --disallowedTools "Write,Edit,NotebookEdit,Agent,Skill" --output-format stream-json --verbose < ${file}.prompt.txt > ${file}.jsonl`,
    )
  }
  const characters = jobs.reduce((sum, job) => sum + job.said.length, 0)
  console.log(`
${jobs.length} sentences, ${characters} characters, about ${Math.ceil(expectedCredits(jobs))} credits, in ${dir}/

Run every batch once, at most three at the same time, from the project folder:

${commands.join('\n\n')}

Then, within a day (the download links expire):
  npm run voice -- --collect ${dir}
  npm run voice -- --ingest`)
}

/** @param {{ dir: string }} command */
async function collect({ dir }) {
  const folder = resolve(dir)
  const found = await batchesIn(folder)
  if (found.length === 0) throw new Error(`${dir} holds no batch: make one with --batches`)
  const lines = await loadLines()
  const config = await loadConfig()

  let saved = 0
  let missing = 0
  let waiting = 0
  /** @type {{ after: number, limit: number } | null} */
  let usage = null
  for (const { name, jobs, saved: before } of found) {
    const left = outstanding(jobs, before)
    if (left.length === 0) {
      console.log(`${name}: all ${jobs.length} were collected before`)
      continue
    }
    const transcript = await readFile(join(folder, `${name}.jsonl`), 'utf8').catch(() => undefined)
    if (transcript === undefined) {
      console.log(`${name}: not run yet`)
      waiting += left.length
      continue
    }
    const run = collectRun(transcript, jobs)
    if (run.finished && run.asked === 0) {
      // The runner never reached the voice service (its tools were not there): nothing was made or charged.
      console.log(`${name}: the run asked for no recording, so nothing was charged. Delete ${name}.jsonl and run the batch again.`)
      waiting += left.length
      continue
    }
    const kept = [...before]
    /** @type {string[]} */
    const problems = []
    for (const job of left) {
      try {
        const item = run.saved.find((entry) => entry.id === job.id)
        if (!item) throw new Error(run.finished ? 'the run left no finished recording of it' : 'no finished recording yet')
        // A link is a line of a transcript: it gets no chance to name a local file or another host.
        if (!isAllowedSource(item.source, config.hosts)) throw new Error('its link does not point to the voice service')
        await saveTake(lines, config, item, job)
        kept.push(job.id)
      } catch (error) {
        problems.push(`${job.id} «${job.text}»: ${/** @type {Error} */ (error).message}`)
      }
    }
    // Only what is safely on disk is written down, so the next --collect goes for the rest. No links: they are signed.
    const record = { saved: kept, of: jobs.length, credits: run.credits, usage: run.usage }
    await writeFile(join(folder, `${name}.done.json`), `${JSON.stringify(record, null, 2)}\n`)
    saved += kept.length - before.length
    missing += problems.length
    if (run.usage && (!usage || run.usage.after > usage.after)) usage = run.usage
    console.log(
      `${name}: saved ${kept.length - before.length} of the ${left.length} still out; the run spent ${run.credits} credits` +
        (run.finished ? '' : '; it has not ended, or was cut short') +
        (run.strangers > 0 ? `; ${run.strangers} recording(s) fit no sentence of the batch` : ''),
    )
    for (const problem of problems) console.log(`  MISSING ${problem}`)
  }

  console.log(`\nSaved ${saved}, still missing ${missing}${waiting > 0 ? `, in batches not run yet ${waiting}` : ''}.`)
  if (usage) console.log(`Account: ${usage.after} of ${usage.limit} credits used.`)
  if (missing > 0) {
    console.log(`
Nothing is written off: a missing recording was paid for if the run made it. Before generating again:
  - a run that has not ended: wait, then --collect again;
  - a failed download: --collect again (it fetches only what is missing, and costs nothing);
  - anything else: look for the recording in the run's flow at ElevenLabs and keep it with --save.
Only when no recording exists: delete the folder of the run, and make new batches.`)
    process.exitCode = 1
  } else if (waiting > 0) console.log('Next: run the other batches, then --collect again.')
  else if (saved > 0) console.log('Next: npm run voice -- --ingest')
}

// ── --ingest ──────────────────────────────────────────────────────────

/** What a clip is, byte for byte: tells a file --ingest made from one somebody put in its place. @param {string} path */
const fingerprint = async (path) => createHash('sha256').update(await readFile(path)).digest('hex').slice(0, 16)

/** @param {{ lang?: string, id?: string }} command */
async function ingest({ lang, id: only }) {
  const lines = await loadLines()
  const langs = langsOf(lines, lang)
  if (only && !langs.some((l) => lines[l].some((line) => line.id === only))) {
    throw new Error(`"${only}" is no sentence of ${langs.join(', ')}`)
  }
  // Stop before anything is touched when the tools are missing.
  await requireTools()

  let ingested = 0
  let failed = 0
  /** @type {string[]} */ const removed = []
  /** @type {string[]} */ const missing = []
  /** @type {string[]} */ const suspicious = []
  /** @type {string[]} */ const notes = []

  for (const l of langs) {
    const dir = audioDir(l)
    const manifest = await loadManifest(l)
    const current = new Set(lines[l].map((line) => line.id))
    const stale = Object.keys(manifest).filter((id) => !current.has(id))

    // Tidying up is for a full pass: --id touches one sentence and nothing else.
    if (!only) {
      for (const name of await list(dir)) {
        if (!name.endsWith('.mp3') || current.has(name.slice(0, -4))) continue
        // Moved, not deleted: a clip made by hand has no take to come back from.
        await mkdir(at(`voice-work/removed/${l}`), { recursive: true })
        await rename(join(dir, name), at(`voice-work/removed/${l}/${Date.now()}-${name}`))
        removed.push(`src/assets/audio/${l}/${name} (moved to voice-work/removed/${l}/)`)
      }
      for (const id of stale) removed.push(`${l}/lines.json: ${id} «${manifest[id].text}»`)
    }

    /** @type {Map<string, Entry>} */
    const entries = new Map(Object.entries(manifest).filter(([id]) => only || current.has(id)))
    for (const line of lines[l]) {
      const { id, text, tone } = line
      const target = join(dir, `${id}.mp3`)
      let hasClip = (await writtenAt(target)) !== undefined
      const entry = entries.get(id)

      if (!only || only === id) {
        try {
          const take = await readTake(l, id)
          const step = ingestStep({ clipSha: hasClip ? await fingerprint(target) : undefined, entry, take: take?.number })
          if (step === 'manual') {
            if (entry && entry.source !== 'manual') notes.push(`${l} ${id} «${text}»: its clip was replaced by hand; it is kept and marked manual`)
            else if (!entry && take) notes.push(`${l} ${id} «${text}»: a clip with no record is kept as made by hand; its takes are ignored`)
            const ms = Math.round((await probe(target)).seconds * 1000)
            entries.set(id, { text, tone, ms, source: 'manual' })
          } else if (step === 'master' && take) {
            await mkdir(dir, { recursive: true })
            const ms = await master(take.file, target)
            const { voice, model, said } = take.sidecar
            entries.set(id, {
              text,
              tone,
              ms,
              source: 'elevenlabs',
              voice,
              model,
              said,
              take: take.number,
              sha: await fingerprint(target),
            })
            hasClip = true
            ingested++
          } else if (step === 'keep' && entry) {
            entries.set(id, { ...entry, text, tone })
          }
        } catch (error) {
          failed++
          notes.push(`${l} ${id} «${text}» FAILED: ${/** @type {Error} */ (error).message}`)
        }
      }

      if (!hasClip) {
        if (entries.delete(id)) removed.push(`${l}/lines.json: ${id} «${text}» (its clip is gone)`)
        missing.push(`${l} ${id} «${text}»`)
      } else {
        const ms = entries.get(id)?.ms
        if (ms !== undefined && isSuspicious(ms, text)) suspicious.push(`${l} ${id} «${text}»: ${ms} ms`)
      }
    }

    const json = serializeManifest(only ? [...lines[l], ...stale.map((id) => ({ id }))] : lines[l], entries)
    if (json === null) await rm(join(dir, 'lines.json'), { force: true })
    else {
      await mkdir(dir, { recursive: true })
      await writeFile(join(dir, 'lines.json'), json)
    }
  }

  for (const note of notes) console.log(note)
  if (removed.length > 0) console.log(`Removed:\n  ${removed.join('\n  ')}`)
  console.log(`Ingested: ${ingested}${failed > 0 ? `, failed: ${failed}` : ''}`)
  console.log(`Still missing: ${missing.length}`)
  for (const item of missing.slice(0, 5)) console.log(`  ${item}`)
  if (missing.length > 5) console.log('  …')
  console.log(`Suspicious length: ${suspicious.length}`)
  for (const item of suspicious) console.log(`  ${item}`)
  if (failed > 0) process.exitCode = 1
}

// ──────────────────────────────────────────────────────────────────────

try {
  const command = parseCommand(process.argv.slice(2))
  if (command.name === 'usage') console.log(usage)
  else if (command.name === 'todo') await todo(command)
  else if (command.name === 'ingest') await ingest(command)
  else if (command.name === 'save') await saveTake(await loadLines(), await loadConfig(), command)
  else if (command.name === 'batches') await batches(command)
  else if (command.name === 'collect') await collect(command)
  else await saveList(command.file)
} catch (error) {
  const { message } = /** @type {Error} */ (error)
  fail(/Unknown command|Unexpected argument|needs a value|^--size|^Use:/.test(message) ? `${message}\n\n${usage}` : message)
}
