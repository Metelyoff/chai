import { describe, expect, it } from 'vitest'
import { batchPrompt, collectRun, expectedCredits, outstanding, splitBatches } from '../../scripts/voice/run.mjs'

/** @param {Partial<import('../../scripts/voice/run.mjs').Job>} over */
const job = (over = {}) => ({
  lang: 'uk',
  id: 'aaaaaaaa',
  text: 'Так, сім!',
  tone: 'found',
  said: '[happy] Так, сім!',
  voice: 'voice-uk',
  model: 'eleven_v4',
  ...over,
})

describe('splitBatches', () => {
  it('keeps one language and one voice in a batch, so a batch stays on one flow', () => {
    const jobs = [
      job({ id: 'a1', said: 'Сім.' }),
      job({ id: 'c1', lang: 'cs', voice: 'voice-cs', said: 'Sedm.' }),
      job({ id: 'a2', said: 'Вісім.' }),
      job({ id: 'c2', lang: 'cs', voice: 'voice-cs', said: 'Osm.' }),
    ]
    expect(splitBatches(jobs, 20).map((batch) => batch.map((entry) => entry.id))).toEqual([
      ['a1', 'a2'],
      ['c1', 'c2'],
    ])
  })

  it('cuts a long language into batches of the given size', () => {
    const jobs = Array.from({ length: 5 }, (_, index) => job({ id: `a${index}`, said: `Сім ${index}.` }))
    expect(splitBatches(jobs, 2).map((batch) => batch.length)).toEqual([2, 2, 1])
  })

  it('refuses a job with no voice: a voice has to be chosen first', () => {
    expect(() => splitBatches([job({ voice: '' })], 20)).toThrow(/voice/)
  })

  it('refuses two jobs of a batch that would be read with the same words', () => {
    expect(() => splitBatches([job({ id: 'a1' }), job({ id: 'a2' })], 20)).toThrow(/same/)
  })
})

describe('outstanding', () => {
  it('is what a batch still has to bring home, so a second collection fetches only that', () => {
    const jobs = [job({ id: 'a1', said: 'Сім.' }), job({ id: 'a2', said: 'Вісім.' }), job({ id: 'a3', said: "Дев'ять." })]
    expect(outstanding(jobs, ['a2']).map((entry) => entry.id)).toEqual(['a1', 'a3'])
    expect(outstanding(jobs, ['a1', 'a2', 'a3'])).toEqual([])
  })
})

describe('expectedCredits', () => {
  it('counts half a credit for every character the narrator is given', () => {
    expect(expectedCredits([job({ said: 'ab' }), job({ said: 'abcd' })])).toBe(3)
  })
})

describe('batchPrompt', () => {
  const jobs = [job({ id: 'a1' }), job({ id: 'a2', said: "[softly] Це дев'ять." })]
  const prompt = batchPrompt(jobs)

  it('carries every narration word for word, with its voice, model and language', () => {
    const items = JSON.parse(prompt.slice(prompt.indexOf('\n[\n') + 1, prompt.indexOf('\n]\n') + 2))
    expect(items).toEqual([
      { n: 1, prompt: '[happy] Так, сім!', voice_id: 'voice-uk', model_id: 'eleven_v4', language_code: 'uk' },
      { n: 2, prompt: "[softly] Це дев'ять.", voice_id: 'voice-uk', model_id: 'eleven_v4', language_code: 'uk' },
    ])
  })

  it('forbids a second call for the same item and asks for one take', () => {
    expect(prompt).toMatch(/never call creative_generate_speech a second time/i)
    expect(prompt).toMatch(/generations_count 1/)
  })

  it('keeps a batch on one flow, so the account is not littered with them', () => {
    expect(prompt).toMatch(/Everything stays on one flow/)
  })

  it('asks for the state of a few recordings at a time: a long answer is cut off and its links are lost', () => {
    expect(prompt).toMatch(/at most 5 session_ids per call/)
  })

  it('stops before generating when the price is far above half a credit a character', () => {
    // The first narration is 17 characters: about 9 credits expected.
    expect(prompt).toMatch(/above 22 credits/)
  })
})

describe('collectRun', () => {
  /** A transcript in the shape `claude -p --output-format stream-json` writes. */
  const transcript = (/** @type {object[]} */ ...events) => events.map((event) => JSON.stringify(event)).join('\n')
  const use = (/** @type {string} */ id, /** @type {string} */ tool, /** @type {object} */ input) => ({
    type: 'assistant',
    message: { content: [{ type: 'tool_use', id, name: `mcp__claude_ai_Elevenlabs_MCP__${tool}`, input }] },
  })
  const result = (/** @type {string} */ id, /** @type {object} */ content) => ({
    type: 'user',
    message: { content: [{ type: 'tool_result', tool_use_id: id, content: JSON.stringify(content) }] },
  })
  const generation = (/** @type {string} */ session, /** @type {string} */ id, credits = 8.5) => ({
    id,
    status: 'completed',
    duration_secs: 1.6,
    price: { credits },
    content_url: `https://files.example/content_generation/${session}/${id}.mp3`,
  })
  const call = (/** @type {string} */ prompt, extra = {}) => ({
    prompt,
    voice_id: 'voice-uk',
    model_id: 'eleven_v4',
    generations_count: 1,
    model_parameters: { language_code: 'uk' },
    ...extra,
  })
  const done = { type: 'result', subtype: 'success' }

  const jobs = [job({ id: 'a1' }), job({ id: 'a2', said: "[softly] Це дев'ять." })]

  it('gives every finished job the link of its own recording', () => {
    const run = collectRun(
      transcript(
        use('t0', 'account_get_usage', {}),
        result('t0', { tier: 'starter', character_count: 100, character_limit: 40000 }),
        use('e1', 'creative_generate_speech', call('[happy] Так, сім!', { estimate_only: true })),
        result('e1', { estimate: { credits: 8.5 } }),
        use('t1', 'creative_generate_speech', call('[happy] Так, сім!')),
        result('t1', { flow_id: 'f', session_ids: ['s1'] }),
        use('t2', 'creative_generate_speech', call("[softly] Це дев'ять.", { flow_id: 'f' })),
        result('t2', { flow_id: 'f', session_ids: ['s2'] }),
        use('t3', 'creative_get_flow_run_status', { flow_id: 'f', session_ids: ['s1', 's2'] }),
        result('t3', {
          all_completed: true,
          generations: [generation('s2', 'g2', 10), generation('s1', 'g1')],
          generation_links: [{ generation_id: 'g1', download_url: 'https://cdn.example/g1.mp3' }],
        }),
        use('t4', 'account_get_usage', {}),
        result('t4', { tier: 'starter', character_count: 119, character_limit: 40000 }),
      ),
      jobs,
    )
    expect(run.saved).toEqual([
      { lang: 'uk', id: 'a1', source: 'https://cdn.example/g1.mp3' },
      { lang: 'uk', id: 'a2', source: 'https://files.example/content_generation/s2/g2.mp3' },
    ])
    expect(run.lost).toEqual([])
    expect(run.credits).toBe(18.5)
    expect(run.usage).toEqual({ before: 100, after: 119, limit: 40000 })
  })

  it('does not take the price check for a recording', () => {
    const run = collectRun(
      transcript(
        use('e1', 'creative_generate_speech', call('[happy] Так, сім!', { estimate_only: true })),
        result('e1', { flow_id: 'x', session_ids: ['sx'] }),
      ),
      jobs,
    )
    expect(run.saved).toEqual([])
    expect(run.lost.map((entry) => entry.id)).toEqual(['a1', 'a2'])
  })

  it('reports a job as lost when its words were changed on the way, and never saves that recording', () => {
    const run = collectRun(
      transcript(
        use('t1', 'creative_generate_speech', call('[happy] Так, сiм!')),
        result('t1', { flow_id: 'f', session_ids: ['s1'] }),
        use('t3', 'creative_get_flow_run_status', { flow_id: 'f', session_ids: ['s1'] }),
        result('t3', { all_completed: true, generations: [generation('s1', 'g1')] }),
      ),
      [jobs[0]],
    )
    expect(run.saved).toEqual([])
    expect(run.lost.map((entry) => entry.id)).toEqual(['a1'])
    expect(run.strangers).toBe(1)
    // The credits were spent all the same.
    expect(run.credits).toBe(8.5)
  })

  it('reports a job whose generation failed or never finished as lost', () => {
    const run = collectRun(
      transcript(
        use('t1', 'creative_generate_speech', call('[happy] Так, сім!')),
        result('t1', { flow_id: 'f', session_ids: ['s1'] }),
        use('t3', 'creative_get_flow_run_status', { flow_id: 'f', session_ids: ['s1'] }),
        result('t3', { has_failures: true, generations: [{ ...generation('s1', 'g1'), status: 'failed' }] }),
      ),
      [jobs[0]],
    )
    expect(run.saved).toEqual([])
    expect(run.lost.map((entry) => entry.id)).toEqual(['a1'])
  })

  it('never gives a sentence the recording of another when one session is claimed by two calls', () => {
    // Should the service ever answer with every session of the flow so far, nothing tells them apart.
    const run = collectRun(
      transcript(
        use('t1', 'creative_generate_speech', call('[happy] Так, сім!')),
        result('t1', { flow_id: 'f', session_ids: ['s1'] }),
        use('t2', 'creative_generate_speech', call("[softly] Це дев'ять.", { flow_id: 'f' })),
        result('t2', { flow_id: 'f', session_ids: ['s1', 's2'] }),
        use('t3', 'creative_get_flow_run_status', { flow_id: 'f', session_ids: ['s1', 's2'] }),
        result('t3', { all_completed: true, generations: [generation('s1', 'g1'), generation('s2', 'g2')] }),
      ),
      jobs,
    )
    expect(run.saved).toEqual([{ lang: 'uk', id: 'a2', source: 'https://files.example/content_generation/s2/g2.mp3' }])
    expect(run.lost.map((entry) => entry.id)).toEqual(['a1'])
  })

  it('does not keep a recording the service says was made from other words', () => {
    const run = collectRun(
      transcript(
        use('t1', 'creative_generate_speech', call('[happy] Так, сім!')),
        result('t1', { flow_id: 'f', session_ids: ['s1'] }),
        use('t3', 'creative_get_flow_run_status', { flow_id: 'f', session_ids: ['s1'] }),
        result('t3', { generations: [{ ...generation('s1', 'g1'), prompt: 'Так, вісім!', model_id: 'eleven_v4' }] }),
      ),
      [jobs[0]],
    )
    expect(run.saved).toEqual([])
    expect(run.strangers).toBe(1)
  })

  it('does not keep a recording that was asked for in another language, or in none', () => {
    for (const parameters of [{ language_code: 'ru' }, undefined]) {
      const run = collectRun(
        transcript(
          use('t1', 'creative_generate_speech', call('[happy] Так, сім!', { model_parameters: parameters })),
          result('t1', { flow_id: 'f', session_ids: ['s1'] }),
          use('t3', 'creative_get_flow_run_status', { flow_id: 'f', session_ids: ['s1'] }),
          result('t3', { generations: [generation('s1', 'g1')] }),
        ),
        [jobs[0]],
      )
      expect(run.saved).toEqual([])
      expect(run.strangers).toBe(1)
    }
  })

  it('takes nothing but an https link for a recording', () => {
    const run = collectRun(
      transcript(
        use('t1', 'creative_generate_speech', call('[happy] Так, сім!')),
        result('t1', { flow_id: 'f', session_ids: ['s1'] }),
        use('t3', 'creative_get_flow_run_status', { flow_id: 'f', session_ids: ['s1'] }),
        result('t3', {
          generations: [generation('s1', 'g1')],
          generation_links: [{ generation_id: 'g1', download_url: '/Users/somebody/private.mp3' }],
        }),
      ),
      [jobs[0]],
    )
    expect(run.saved).toEqual([{ lang: 'uk', id: 'a1', source: 'https://files.example/content_generation/s1/g1.mp3' }])
  })

  it('reads on when an answer has an unexpected shape', () => {
    const run = collectRun(
      transcript(
        use('t1', 'creative_generate_speech', call('[happy] Так, сім!')),
        result('t1', { flow_id: 'f', session_ids: 's1', results: [{ session_id: 's1' }] }),
        use('t3', 'creative_get_flow_run_status', { flow_id: 'f', session_ids: ['s1'] }),
        result('t3', { generations: 'later', generation_links: null }),
        use('t4', 'creative_get_flow_run_status', { flow_id: 'f', session_ids: ['s1'] }),
        result('t4', { generations: [generation('s1', 'g1')] }),
      ),
      [jobs[0]],
    )
    expect(run.saved.map((entry) => entry.id)).toEqual(['a1'])
  })

  it('tells a run that ended from one that is still writing or was cut short', () => {
    const lines = [use('t1', 'creative_generate_speech', call('[happy] Так, сім!')), result('t1', { session_ids: ['s1'] })]
    expect(collectRun(transcript(...lines), jobs).finished).toBe(false)
    expect(collectRun(transcript(...lines, done), jobs).finished).toBe(true)
  })

  it('counts the generations a run asked for, so a run that never reached the service is told apart', () => {
    // A runner that found no tools of the voice service answers in words and calls nothing: nothing was charged.
    expect(collectRun(transcript(done), jobs).asked).toBe(0)
    // A price check is free and asks for nothing either.
    const check = use('t0', 'creative_generate_speech', { ...call('[happy] Так, сім!'), estimate_only: true })
    expect(collectRun(transcript(check, done), jobs).asked).toBe(0)
    const real = use('t1', 'creative_generate_speech', call('[happy] Так, сім!'))
    expect(collectRun(transcript(check, real, done), jobs).asked).toBe(1)
  })

  it('survives lines that are not JSON and results that are not ours', () => {
    const run = collectRun(`not json\n${transcript(result('zz', { hello: 1 }))}\n`, [jobs[0]])
    expect(run.saved).toEqual([])
    expect(run.lost.map((entry) => entry.id)).toEqual(['a1'])
  })
})
