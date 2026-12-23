import { describe, expect, it } from 'vitest'
import {
  classify,
  expectedMs,
  gainDb,
  isSuspicious,
  latestTake,
  narration,
  nextTake,
  ingestStep,
  isAllowedSource,
  parseCommand,
  parseRedo,
  planTodo,
  serializeManifest,
} from '../../scripts/voice/plan.mjs'

const config = {
  model: 'eleven_v4',
  voices: { uk: { id: 'vUK', name: '' }, en: { id: 'vEN', name: '' }, cs: { id: '', name: '' } },
  tones: { task: '[clearly]', count: '', found: '', hint: '', cheer: '', invite: '' },
  say: { uk: { сім: 'сі+м' }, en: {}, cs: {} },
  hosts: [],
}

/** @type {import('../../src/kit/voice-lines.js').SpokenLine} */
const line = { id: 'aaaa0001', lang: 'en', text: 'Now two.', tone: 'task', from: ['nextIs'] }
const entry = { said: '[clearly] Now two.', voice: 'vEN', model: 'eleven_v4', source: /** @type {const} */ ('elevenlabs') }
const take = { said: '[clearly] Now two.', voice: 'vEN', model: 'eleven_v4', savedAt: '2026-01-02T00:00:00.000Z' }
const before = Date.parse('2026-01-01T00:00:00.000Z')
const after = Date.parse('2026-01-03T00:00:00.000Z')

describe('narration', () => {
  it('puts the tone before the text', () => {
    expect(narration(line, config)).toBe('[clearly] Now two.')
  })

  it('has no leading space without a tone, and makes a sentence of a bare word', () => {
    // "Two." is read as a word said on its own; "two." as the tail of something.
    expect(narration({ lang: 'en', text: 'two', tone: 'count' }, config)).toBe('Two.')
    expect(narration({ lang: 'uk', text: "п'ять", tone: 'count' }, config)).toBe("П'ять.")
    expect(narration({ lang: 'cs', text: 'čtyři', tone: 'count' }, config)).toBe('Čtyři.')
  })

  it.each(['Go!', 'Who?', 'Wait…', 'End.'])('keeps the ending of "%s"', (text) => {
    expect(narration({ lang: 'en', text, tone: 'count' }, config)).toBe(text)
  })

  it('reads the replacement of a mispronounced text, in that language only', () => {
    // A replacement is read as it is written: whoever wrote it chose every letter.
    expect(narration({ lang: 'uk', text: 'сім', tone: 'count' }, config)).toBe('сі+м.')
    expect(narration({ lang: 'cs', text: 'сім', tone: 'count' }, config)).toBe('Сім.')
  })
})

describe('suspicious length', () => {
  it('expects 300 ms and 75 ms per character', () => {
    expect(expectedMs('12345678')).toBe(900)
  })

  it('flags a clip far shorter or far longer than the text', () => {
    expect(isSuspicious(314, '12345678')).toBe(true)
    expect(isSuspicious(315, '12345678')).toBe(false)
    expect(isSuspicious(1980, '12345678')).toBe(false)
    expect(isSuspicious(1981, '12345678')).toBe(true)
  })
})

describe('which lines are to do', () => {
  it('has a line without a recording to do', () => {
    expect(classify(line, {}, config)).toBe('todo')
  })

  it('is done when the clip was made from what the config says now', () => {
    expect(classify(line, { entry, clipAt: before }, config)).toBe('done')
  })

  it.each(['said', 'voice', 'model'])('redoes a clip whose %s changed', (field) => {
    expect(classify(line, { entry: { ...entry, [field]: 'old' }, clipAt: before }, config)).toBe('todo')
  })

  it('redoes a clip that is gone', () => {
    expect(classify(line, { entry }, config)).toBe('todo')
  })

  it('never redoes a manual recording, listed or not yet', () => {
    expect(classify(line, { entry: { source: /** @type {const} */ ('manual') }, clipAt: before, take }, config)).toBe('done')
    expect(classify(line, { clipAt: before }, config)).toBe('done')
  })

  it('waits for the ingest of a saved take', () => {
    expect(classify(line, { take }, config)).toBe('waiting')
    expect(classify(line, { entry, clipAt: before, take }, config)).toBe('waiting')
  })

  it('forgets a take that is already in the published clip', () => {
    expect(classify(line, { entry, clipAt: after, take }, config)).toBe('done')
  })

  it('still wants a new take when the saved one is out of date', () => {
    expect(classify(line, { take: { ...take, voice: 'old' } }, config)).toBe('todo')
  })

  it('splits the lines into those to generate and those to ingest', () => {
    const second = { ...line, id: 'aaaa0002', text: 'Now six.' }
    const plan = planTodo([line, second], (item) => (item === line ? { take } : {}), config)
    expect(plan.waiting).toEqual([line])
    expect(plan.todo).toEqual([
      { lang: 'en', id: 'aaaa0002', text: 'Now six.', tone: 'task', said: '[clearly] Now six.', voice: 'vEN', model: 'eleven_v4' },
    ])
  })
})

describe('takes', () => {
  const names = ['take-1.mp3', 'take-1.json', 'take-2.mp3', 'take-2.json', 'take-10.mp3', 'take-10.json', 'take-11.mp3', 'x']

  it('lets the highest complete take win', () => {
    expect(latestTake(names)).toBe(10)
    expect(latestTake(['take-1.mp3'])).toBeUndefined()
  })

  it('never writes over a file that is there', () => {
    expect(nextTake(names)).toBe(12)
    expect(nextTake([])).toBe(1)
  })
})

describe('loudness', () => {
  it('brings the mean to the common level', () => {
    expect(gainDb({ mean: -30, max: -15 })).toBe(10)
    expect(gainDb({ mean: -12, max: -1 })).toBe(-8)
  })

  it('stops short of the peak ceiling', () => {
    expect(gainDb({ mean: -30, max: -6 })).toBe(4.5)
  })
})

describe('lines.json', () => {
  it('keeps the order of the lines, even for ids that look like numbers', () => {
    const lines = [{ id: 'f0000000' }, { id: '12345678' }, { id: 'absent00' }]
    const entries = new Map([
      ['12345678', { text: 'b' }],
      ['f0000000', { text: 'a' }],
    ])
    const json = /** @type {string} */ (serializeManifest(lines, entries))
    expect(JSON.parse(json)).toEqual({ f0000000: { text: 'a' }, 12345678: { text: 'b' } })
    expect(json.indexOf('f0000000')).toBeLessThan(json.indexOf('12345678'))
    expect(json.endsWith('}\n')).toBe(true)
  })

  it('is not written when there is nothing in it', () => {
    expect(serializeManifest([{ id: 'a' }], new Map())).toBeNull()
  })
})

describe('what --ingest does with one sentence', () => {
  const made = { source: /** @type {const} */ ('elevenlabs'), take: 1, sha: 'aaaa' }

  it('makes the clip from a take when there is none yet', () => {
    expect(ingestStep({ take: 1 })).toBe('master')
  })

  it('makes it again from a newer take', () => {
    expect(ingestStep({ clipSha: 'aaaa', entry: made, take: 2 })).toBe('master')
  })

  it('leaves a clip alone that already comes from the latest take', () => {
    expect(ingestStep({ clipSha: 'aaaa', entry: made, take: 1 })).toBe('keep')
  })

  it('never writes a take over a file somebody put in its place by hand', () => {
    // The clip is no longer the one --ingest made: its fingerprint differs.
    expect(ingestStep({ clipSha: 'bbbb', entry: made, take: 1 })).toBe('manual')
    expect(ingestStep({ clipSha: 'bbbb', entry: made, take: 2 })).toBe('manual')
  })

  it('keeps a clip that is marked as made by hand, and one that has no record at all', () => {
    expect(ingestStep({ clipSha: 'cccc', entry: { source: 'manual' }, take: 3 })).toBe('manual')
    expect(ingestStep({ clipSha: 'cccc' })).toBe('manual')
    expect(ingestStep({ clipSha: 'cccc', take: 1 })).toBe('manual')
  })

  it('has nothing to do for a sentence with no clip and no take', () => {
    expect(ingestStep({})).toBe('none')
    expect(ingestStep({ entry: made })).toBe('none')
  })
})

describe('where a take may be downloaded from', () => {
  const hosts = ['elevenlabsusercontent.com', 'storage.googleapis.com']

  it('accepts the listed hosts and their subdomains over https', () => {
    expect(isAllowedSource('https://elevenlabsusercontent.com/a/b.mp3', hosts)).toBe(true)
    expect(isAllowedSource('https://cdn.elevenlabsusercontent.com/a/b.mp3', hosts)).toBe(true)
    expect(isAllowedSource('https://storage.googleapis.com/x/y.mp3?sig=1', hosts)).toBe(true)
  })

  it('refuses every other host, look-alikes and plain http', () => {
    expect(isAllowedSource('https://example.com/a.mp3', hosts)).toBe(false)
    expect(isAllowedSource('https://evil-elevenlabsusercontent.com/a.mp3', hosts)).toBe(false)
    expect(isAllowedSource('https://elevenlabsusercontent.com.evil.io/a.mp3', hosts)).toBe(false)
    expect(isAllowedSource('http://storage.googleapis.com/x.mp3', hosts)).toBe(false)
    expect(isAllowedSource('https://localhost/x.mp3', hosts)).toBe(false)
    expect(isAllowedSource('not a url', hosts)).toBe(false)
  })

  it('accepts nothing when no host is listed', () => {
    expect(isAllowedSource('https://storage.googleapis.com/x.mp3', [])).toBe(false)
  })
})

describe('the list of sentences to record again', () => {
  it('reads the lines the listening page copies, notes and all', () => {
    const pasted = [
      'uk 0d032bbf «Знайди число три»: наголос на перший склад',
      '',
      '  cs 7b100e27 «Ano, sedm!»',
      'en e04fc420',
    ].join('\n')
    expect(parseRedo(pasted)).toEqual([
      { lang: 'uk', id: '0d032bbf' },
      { lang: 'cs', id: '7b100e27' },
      { lang: 'en', id: 'e04fc420' },
    ])
  })

  it('names a sentence once, however often it was pasted', () => {
    expect(parseRedo('uk 0d032bbf «…»\nuk 0d032bbf «…»: ще раз')).toEqual([{ lang: 'uk', id: '0d032bbf' }])
  })

  it('refuses a line it cannot read, so that nothing is silently left out', () => {
    expect(() => parseRedo('uk 0d032bbf «…»\nтретій рядок звучить дивно')).toThrow(/line 2/)
    expect(() => parseRedo('\n \n')).toThrow(/no sentence/)
  })
})

describe('command line', () => {
  it('asks for usage when run with nothing', () => {
    expect(parseCommand([])).toEqual({ name: 'usage' })
  })

  it('reads each command', () => {
    expect(parseCommand(['--todo', '--json', '--lang', 'uk'])).toEqual({ name: 'todo', json: true, lang: 'uk' })
    expect(parseCommand(['--save', 'uk', 'abc', 'a.mp3'])).toEqual({ name: 'save', lang: 'uk', id: 'abc', source: 'a.mp3' })
    expect(parseCommand(['--save-list', 'list.json'])).toEqual({ name: 'save-list', file: 'list.json' })
    expect(parseCommand(['--ingest', '--id', 'abc'])).toEqual({ name: 'ingest', id: 'abc' })
  })

  it('reads the commands of a generation run', () => {
    expect(parseCommand(['--batches'])).toEqual({ name: 'batches', size: 20 })
    expect(parseCommand(['--batches', '--lang', 'cs', '--size', '8'])).toEqual({ name: 'batches', lang: 'cs', size: 8 })
    expect(parseCommand(['--collect', 'voice-work/runs/a'])).toEqual({ name: 'collect', dir: 'voice-work/runs/a' })
    expect(parseCommand(['--batches', '--redo', 'flagged.txt'])).toEqual({ name: 'batches', size: 20, redo: 'flagged.txt' })
  })

  it.each([
    [['--batches', '--size', '0'], /--size/],
    [['--batches', '--size', '21'], /--size/],
    [['--batches', '--size', 'many'], /--size/],
    [['--collect'], /--collect <folder>/],
    [['--nope'], /Unknown command/],
    [['--todo', '--lnag', 'uk'], /--lnag/],
    [['--todo', '--lang'], /--lang needs a value/],
    [['--todo', 'uk'], /"uk"/],
    [['--ingest', '--json'], /--json/],
    [['--save', 'uk', 'abc'], /--save <lang> <id> <source>/],
    [['--save-list'], /--save-list <file.json>/],
  ])('rejects %j', (argv, message) => {
    expect(() => parseCommand(argv)).toThrow(message)
  })
})
