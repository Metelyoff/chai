import { afterEach, describe, expect, it, vi } from 'vitest'
import { createRng } from '../../src/engine/rng.js'
import { Aborted, createScope } from '../../src/engine/scope.js'
import { createSession } from '../../src/kit/flow/round.js'

const phrase = (/** @type {string} */ text) => ({ uk: text, en: text, cs: text })
const content = {
  id: 'ways',
  ordered: false,
  countable: false,
  confusables: [],
  items: [
    { id: 'left', glyph: '←', names: phrase('left') },
    { id: 'right', glyph: '→', names: phrase('right') },
  ],
}

/** @type {import('../../src/engine/scope.js').Scope[]} */
const scopes = []
afterEach(() => {
  scopes.splice(0).forEach((scope) => scope.dispose())
})

const tile = () =>
  /** @type {HTMLElement} */ (/** @type {unknown} */ (Object.assign(new EventTarget(), { dataset: {} })))
/** A tap by keyboard: the path that needs no pointer. @param {HTMLElement} element */
const tap = (element) => element.dispatchEvent(Object.assign(new Event('click'), { detail: 0 }))

/**
 * A session on a pretend screen. `log` is everything said and shown, in order.
 * @param {{ echo?: { rate: number, times?: number }, timelines?: Record<string, (...args: any[]) => any> }} [extra]
 */
function setup({ echo, timelines = {} } = {}) {
  /** @type {any[]} */
  const log = []
  const scope = createScope({ speed: 100 })
  scopes.push(scope)
  const refs = {}
  const ctx = /** @type {any} */ ({
    i18n: {
      lang: 'en',
      phraseParts: (/** @type {{ en: string }} */ text) => [{ text: text.en }],
      parts: (/** @type {string} */ key) => [{ text: key }],
      list: () => ['praise'],
    },
    voice: {
      say: (/** @type {string} */ _lang, /** @type {{ text: string }[]} */ parts, /** @type {any} */ options) => {
        const text = parts.map((part) => part.text).join('')
        log.push(options ? { say: text, ...options } : { say: text })
        return Promise.resolve(true)
      },
    },
    sfx: { play() {} },
    progress: { recordAnswer: vi.fn() },
    rng: createRng(1),
    isTest: true,
  })
  const theme = /** @type {any} */ ({
    id: 'sea',
    phrases: { intro: phrase('intro'), groupDone: phrase('past'), win: phrase('win') },
    timelines: { correct() {}, wrong() {}, progress() {}, win() {}, ...timelines },
    echo,
  })
  const stage = tile()
  const prompt = /** @type {any} */ ({ set() {} })
  const session = createSession({ ctx, scope, theme, refs, content, stage, prompt })
  const tiles = new Map([
    ['left', tile()],
    ['right', tile()],
  ])
  /** @param {Partial<import('../../src/kit/flow/round.js').Ask>} [ask] */
  async function answer(ask = {}) {
    const done = session.ask({ expected: 'left', tiles, prompt: [{ text: 'task' }], announce: 'name', ...ask })
    tap(/** @type {HTMLElement} */ (tiles.get('left')))
    return done
  }
  /** In the middle of a stage: no cheer follows the answer. */
  async function begin() {
    session.start({ groups: 1 })
    await session.beginGroup({ steps: 5 })
  }
  return { log, scope, refs, ctx, session, tiles, begin, answer }
}

describe('session.approach', () => {
  it('plays what the theme shows coming, on the side it was told', async () => {
    const approach = vi.fn()
    const { session, refs, ctx } = setup({ timelines: { approach } })
    await session.approach({ side: 'left' })
    expect(approach).toHaveBeenCalledWith(refs, { side: 'left' }, ctx)
  })

  it('is nothing in a theme that shows nothing', async () => {
    await expect(setup().session.approach({ side: 'ahead' })).resolves.toBeUndefined()
  })

  it('may be left alone: going home meanwhile is not an unhandled error', async () => {
    const unhandled = vi.fn()
    process.on('unhandledRejection', unhandled)
    const endless = () => ({ kill() {}, eventCallback() {}, totalDuration: () => 60 })
    const { session, scope } = setup({ timelines: { approach: endless } })
    void session.approach({ side: 'ahead' })
    const awaited = session.approach({ side: 'ahead' })
    scope.dispose()
    // Whoever does wait for it still learns that the screen is gone.
    await expect(awaited).rejects.toBeInstanceOf(Aborted)
    await new Promise((resolve) => setTimeout(resolve, 10))
    process.off('unhandledRejection', unhandled)
    expect(unhandled).not.toHaveBeenCalled()
  })
})

describe('ask with echo', () => {
  it('repeats the bare name in the voice of the theme, after the name and before the cheer', async () => {
    /** @type {any[]} */
    let log = []
    const made = setup({ echo: { rate: 1.6 }, timelines: { echo: () => void log.push('flap') } })
    log = made.log
    made.session.start({ groups: 2 })
    await made.session.beginGroup({ steps: 1 })
    await made.answer({ echo: true })
    const after = log.slice(log.findIndex((entry) => entry.say === 'left'))
    expect(after.slice(0, 1)).toEqual([{ say: 'left' }])
    expect(after.slice(1, 3)).toEqual(expect.arrayContaining([{ say: 'left', rate: 1.6, times: 2 }, 'flap']))
    expect(after[3].say).toMatch(/^past/)
    expect(after).toHaveLength(4)
  })

  it('says it as many times as the theme wants', async () => {
    const { log, begin, answer } = setup({ echo: { rate: 1.5, times: 3 } })
    await begin()
    await answer({ echo: true })
    expect(log.at(-1)).toEqual({ say: 'left', rate: 1.5, times: 3 })
  })

  it('is silent in a theme where nobody repeats words', async () => {
    const flap = vi.fn()
    const { log, begin, answer } = setup({ timelines: { echo: flap } })
    await begin()
    await answer({ echo: true })
    expect(log.at(-1)).toEqual({ say: 'left' })
    expect(flap).not.toHaveBeenCalled()
  })

  it('is silent when the mechanic did not ask for it', async () => {
    const { log, begin, answer } = setup({ echo: { rate: 1.6 } })
    await begin()
    await answer()
    expect(log.at(-1)).toEqual({ say: 'left' })
  })

  it('says nothing more once the child went home', async () => {
    const made = setup({ echo: { rate: 1.6 } })
    made.ctx.voice.say = vi.fn(() => {
      // The screen closes while the name is being said.
      if (made.ctx.voice.say.mock.calls.length === 2) made.scope.dispose()
      return Promise.resolve(false)
    })
    await expect(made.answer({ echo: true })).rejects.toBeInstanceOf(Aborted)
    await new Promise((resolve) => setTimeout(resolve, 10))
    expect(made.ctx.voice.say).toHaveBeenCalledTimes(2)
  })
})

describe('ask with help from the start', () => {
  it('glows before any mistake with `glowAfter: 0`, and stops when it is answered', async () => {
    const { session, tiles } = setup()
    const left = /** @type {HTMLElement} */ (tiles.get('left'))
    const done = session.ask({ expected: 'left', tiles, prompt: [{ text: 'task' }], glowAfter: 0 })
    expect(left.dataset.hint).toBe('')
    expect(tiles.get('right')?.dataset.hint).toBeUndefined()
    tap(left)
    await done
    expect(left.dataset.hint).toBeUndefined()
  })
})

describe('when answers are taken', () => {
  const task = [{ text: 'task' }]
  const wait = (/** @type {number} */ ms) => new Promise((resolve) => setTimeout(resolve, ms))

  it('is open while a question waits, and closed before it, in the pause after a mistake and after the answer', async () => {
    const { session, tiles } = setup()
    expect(session.open).toBe(false)
    const done = session.ask({ expected: 'left', tiles, prompt: task })
    expect(session.open).toBe(true)
    tap(/** @type {HTMLElement} */ (tiles.get('right')))
    expect(session.open).toBe(false)
    await wait(30)
    expect(session.open).toBe(true)
    tap(/** @type {HTMLElement} */ (tiles.get('left')))
    expect(session.open).toBe(false)
    await done
    expect(session.open).toBe(false)
  })

  it('tells when the task was said, and again after the pause that follows a mistake', async () => {
    const { session, tiles, ctx } = setup()
    /** @type {(value: boolean) => void} */
    let said = () => {}
    ctx.voice.say = () => new Promise((resolve) => (said = resolve))
    const onReady = vi.fn()
    void session.ask({ expected: 'left', tiles, prompt: task, onReady }).catch(() => {})
    await wait(30)
    // He has not heard yet what is asked.
    expect(onReady).not.toHaveBeenCalled()
    said(true)
    await wait(5)
    expect(onReady.mock.calls).toEqual([[false]])

    tap(/** @type {HTMLElement} */ (tiles.get('right')))
    expect(onReady).toHaveBeenCalledTimes(1)
    await wait(30)
    expect(onReady.mock.calls).toEqual([[false], [true]])
    expect(session.open).toBe(true)
  })

  it('does not tell it of a question that is already answered', async () => {
    const { session, tiles, begin } = setup()
    await begin()
    const onReady = vi.fn()
    const done = session.ask({ expected: 'left', tiles, prompt: task, onReady })
    tap(/** @type {HTMLElement} */ (tiles.get('left')))
    await done
    await wait(30)
    expect(onReady).not.toHaveBeenCalled()
  })
})
