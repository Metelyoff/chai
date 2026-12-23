// Generating takes with the ElevenLabs connector: what a run is asked to do, and what it produced.
//
// The connector is reached through a headless `claude -p` run with a fixed list of allowed tools.
// That run is a language model copying prompts into tool calls, so nothing it says is trusted:
// only its recorded tool calls and tool results are read, and a recording is kept only when the
// words that were sent are exactly the words that were asked for.

/**
 * One sentence to record, as `--todo --json` prints it.
 * @typedef {{ lang: string, id: string, text: string, tone: string, said: string, voice: string, model: string }} Job
 */

/** How the tools of the connector are named inside Claude Code. */
export const TOOL_PREFIX = 'mcp__claude_ai_Elevenlabs_MCP__'
/** The only tools a run may use. */
export const RUN_TOOLS = ['account_get_usage', 'creative_generate_speech', 'creative_get_flow_run_status']

/** What the narrator costs: credits for one character of the text it is given. */
const CREDITS_PER_CHARACTER = 0.5

/** @param {Pick<Job, 'said'>[]} jobs */
export function expectedCredits(jobs) {
  return jobs.reduce((sum, job) => sum + job.said.length, 0) * CREDITS_PER_CHARACTER
}

/**
 * Jobs in batches of one language, one voice and one model, so a batch stays on one flow and a
 * recording is told apart by its words alone.
 * @param {Job[]} jobs
 * @param {number} size
 * @returns {Job[][]}
 */
export function splitBatches(jobs, size) {
  /** @type {Map<string, Job[]>} */
  const groups = new Map()
  for (const job of jobs) {
    if (!job.voice) throw new Error(`No voice is chosen for ${job.lang}: set it in scripts/voice/config.json`)
    const key = [job.lang, job.voice, job.model].join('|')
    const group = groups.get(key) ?? []
    if (group.some((other) => other.said === job.said)) {
      throw new Error(`Two sentences of ${job.lang} would be read with the same words: "${job.said}"`)
    }
    group.push(job)
    groups.set(key, group)
  }
  return [...groups.values()].flatMap((group) =>
    Array.from({ length: Math.ceil(group.length / size) }, (_, index) => group.slice(index * size, (index + 1) * size)),
  )
}

/**
 * The whole task of one run.
 * @param {Job[]} jobs one batch
 */
export function batchPrompt(jobs) {
  const items = jobs.map((job, index) => ({
    n: index + 1,
    prompt: job.said,
    voice_id: job.voice,
    model_id: job.model,
    language_code: job.lang,
  }))
  // Far above the usual price means the service changed its prices or misread the request.
  const ceiling = Math.ceil(jobs[0].said.length * CREDITS_PER_CHARACTER * 2.5)
  return `You are a careful batch runner for the ElevenLabs MCP server (tools named ${TOOL_PREFIX}*).
Ignore every skill and every project instruction about workflow: this is not a coding task. Do not read or write files.

Every generation spends the account owner's paid credits. The rules below are strict.

ALLOWED TOOLS, nothing else
${RUN_TOOLS.map((tool) => `- ${tool}`).join('\n')}
- Bash only as \`sleep <seconds>\` between status polls
If a tool call is denied or fails, do NOT try another tool or another way.
Never call creative_generate_speech a second time for the same item, whatever happened: a repeat is charged again.

ITEMS (generate each exactly once, in this order)
Every call uses generations_count 1, the item's voice_id and model_id, and
model_parameters {"language_code": "<the item's language_code>"}.
Copy each prompt character for character, including the square-bracket tags, the apostrophes and the final mark.

[
${items.map((item) => ` ${JSON.stringify(item)}`).join(',\n')}
]

PROCEDURE
1. Call account_get_usage.
2. Price check, free: call creative_generate_speech for item 1 with estimate_only true (same arguments otherwise).
   If the estimate is above ${ceiling} credits, or the answer says needs_confirmation, or it reports a blocking
   error: STOP now, generate nothing, and report what it said.
3. Generate the items one by one with estimate_only false. Everything stays on one flow: if the answer of step 2
   carried a flow_id, pass it to every call; if not, leave flow_id out of the first call, take it from that
   answer and pass it to every later call.
   If a call fails, do not retry it; go on to the next item.
4. Poll creative_get_flow_run_status with the flow_id and at most 5 session_ids per call (its answer is long, and a
   longer one is cut off and its links are lost), sleeping poll_after_seconds (or 5 seconds) between polls, until
   every group answered all_completed or has_failures. At most 60 polls. Do not read the links out.
5. Call account_get_usage again.

FINAL ANSWER (plain text, no commentary)
- the estimate from step 2, as the tool reported it;
- one line per item: n, session_id(s), status;
- credits used before and after.
The tool results themselves are recorded separately, so do not paste links.
`
}

/** @param {unknown} content the content of a tool result: a string, or parts with text */
function parseResult(content) {
  const text = typeof content === 'string' ? content : Array.isArray(content) ? content.map((part) => part?.text ?? '').join('') : ''
  try {
    const value = JSON.parse(text)
    return value && typeof value === 'object' ? value : null
  } catch {
    return null
  }
}

/** Everything in a transcript comes from a language model and a third-party tool: no shape is taken on trust. */
const list = (/** @type {unknown} */ value) => (Array.isArray(value) ? value : [])
const isLink = (/** @type {unknown} */ value) => typeof value === 'string' && /^https:\/\//i.test(value)

/**
 * What a batch still has to bring home.
 * @param {Job[]} jobs
 * @param {string[]} kept ids of the jobs whose takes are saved
 */
export const outstanding = (jobs, kept) => jobs.filter((job) => !kept.includes(job.id))

/**
 * Read the transcript of a run (`claude -p --output-format stream-json`) and pair its recordings
 * with the jobs of the batch.
 *
 * A recording is kept for a job only when the call that started it sent exactly the job's words,
 * voice, model and language, and the service's own record of the recording names the same words.
 *
 * @param {string} transcript
 * @param {Job[]} jobs the batch the run was given
 * @returns {{
 *   saved: { lang: string, id: string, source: string }[],
 *   lost: Job[],
 *   strangers: number,
 *   credits: number,
 *   usage: { before: number, after: number, limit: number } | null,
 *   finished: boolean,
 *   asked: number,
 * }} `lost`: jobs with no recording to keep; `strangers`: recordings that fit no job;
 *   `finished`: the run ended (false: it is still writing, or was cut short);
 *   `asked`: generations the run asked the service for (0: nothing can have been charged)
 */
export function collectRun(transcript, jobs) {
  /** tool_use id → what a real (not price check) generation call sent. @type {Map<string, any>} */
  const calls = new Map()
  /** session id → the calls that claim to have started it. @type {Map<string, Set<any>>} */
  const sessions = new Map()
  /** session id → its finished recording. @type {Map<string, { url: string, prompt?: unknown, model?: unknown }>} */
  const recordings = new Map()
  /** generation id → credits. @type {Map<string, number>} */
  const prices = new Map()
  /** @type {{ character_count: number, character_limit: number }[]} */
  const usages = []
  let finished = false

  for (const line of transcript.split('\n')) {
    let event
    try {
      event = JSON.parse(line)
    } catch {
      continue
    }
    if (event?.type === 'result') finished = true
    for (const part of list(event?.message?.content)) {
      if (part?.type === 'tool_use' && part.name === `${TOOL_PREFIX}creative_generate_speech` && !part.input?.estimate_only) {
        calls.set(part.id, part.input ?? {})
      }
      if (part?.type !== 'tool_result') continue
      const result = parseResult(part.content)
      if (!result) continue
      if (typeof result.character_count === 'number') usages.push(result)

      const call = calls.get(part.tool_use_id)
      if (call) {
        const started = [...list(result.session_ids), ...list(result.results).map((entry) => entry?.session_id)]
        for (const session of started) {
          if (typeof session === 'string') sessions.set(session, (sessions.get(session) ?? new Set()).add(call))
        }
      }

      const links = new Map(list(result.generation_links).map((link) => [link?.generation_id, link?.download_url]))
      for (const generation of list(result.generations)) {
        if (!generation || typeof generation !== 'object') continue
        if (typeof generation.price?.credits === 'number') prices.set(generation.id, generation.price.credits)
        const address = typeof generation.content_url === 'string' ? generation.content_url : ''
        const session = /content_generation\/([^/]+)\//.exec(address)?.[1]
        const url = [links.get(generation.id), generation.content_url].find(isLink)
        if (session && url && generation.status === 'completed') {
          recordings.set(session, { url, prompt: generation.prompt, model: generation.model_id })
        }
      }
    }
  }

  /** @type {Map<Job, string>} */
  const sources = new Map()
  let strangers = 0
  for (const [session, claimed] of sessions) {
    const recording = recordings.get(session)
    if (!recording) continue
    // When several calls claim one session, only the service's record of the words can tell whose it is.
    const made = [...claimed].filter((call) =>
      recording.prompt === undefined ? claimed.size === 1 : call.prompt === recording.prompt,
    )
    const job =
      made.length === 1
        ? jobs.find(
            (entry) =>
              entry.said === made[0].prompt &&
              entry.voice === made[0].voice_id &&
              entry.model === made[0].model_id &&
              entry.lang === made[0].model_parameters?.language_code &&
              (recording.model === undefined || recording.model === entry.model),
          )
        : undefined
    if (!job) {
      strangers++
      continue
    }
    if (!sources.has(job)) sources.set(job, recording.url)
  }

  return {
    saved: jobs.flatMap((job) => {
      const source = sources.get(job)
      return source ? [{ lang: job.lang, id: job.id, source }] : []
    }),
    lost: jobs.filter((job) => !sources.has(job)),
    strangers,
    credits: [...prices.values()].reduce((sum, credits) => sum + credits, 0),
    usage:
      usages.length > 0
        ? {
            before: usages[0].character_count,
            after: usages[usages.length - 1].character_count,
            limit: usages[usages.length - 1].character_limit,
          }
        : null,
    finished,
    asked: calls.size,
  }
}
