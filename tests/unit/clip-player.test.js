import { describe, expect, it, vi } from 'vitest'
import { createClipPlayer } from '../../src/engine/clip-player.js'

/**
 * An audio context that writes down what happens to its sources.
 * @param {{ state?: string, wakes?: boolean }} [options] `wakes`: does `resume` bring the sound back
 */
function fakeContext({ state = 'running', wakes = true } = {}) {
  /** @type {{ buffer: any, playbackRate: { value: number }, onended: null | (() => void), started: boolean, stopped: boolean, connected: boolean }[]} */
  const sources = []
  return {
    state,
    destination: 'speakers',
    sources,
    resume: vi.fn(async function () {
      // @ts-ignore the fake context itself
      if (wakes) this.state = 'running'
    }),
    decodeAudioData: vi.fn(async (/** @type {any} */ data) => {
      if (data === 'garbage') throw new Error('EncodingError')
      return { duration: 1.5, from: data }
    }),
    createBufferSource() {
      const source = {
        playbackRate: { value: 1 },
        /** @type {any} */
        buffer: null,
        /** @type {null | (() => void)} */
        onended: null,
        started: false,
        stopped: false,
        connected: false,
        connect() {
          this.connected = true
        },
        disconnect() {
          this.connected = false
        },
        start() {
          this.started = true
        },
        // As in a browser: a source that is stopped reports its end too.
        stop() {
          this.stopped = true
          this.onended?.()
        },
      }
      sources.push(source)
      return source
    },
  }
}

/** Serves every address with its own text as the file. */
const fakeFetch = () => vi.fn(async (/** @type {string} */ url) => ({ ok: true, status: 200, arrayBuffer: async () => url }))

/** @param {ReturnType<typeof fakeContext>} context @param {object} [extra] */
const make = (context, extra = {}) =>
  createClipPlayer(/** @type {any} */ ({ context, fetchFile: fakeFetch(), ...extra }))

describe('clip player', () => {
  it('plays a file through the shared audio context and tells when it ended', async () => {
    const context = fakeContext()
    const clip = await make(context).load('a.mp3')
    expect(clip.seconds).toBe(1.5)
    expect(context.sources).toHaveLength(0)

    const ended = vi.fn()
    clip.start(ended)
    const [source] = context.sources
    expect(source).toMatchObject({ started: true, connected: true })
    expect(source.buffer.from).toBe('a.mp3')
    expect(ended).not.toHaveBeenCalled()
    source.onended?.()
    expect(ended).toHaveBeenCalledTimes(1)
    expect(source.connected).toBe(false)
  })

  it('plays faster and higher when asked, and as recorded when not', async () => {
    const context = fakeContext()
    const clip = await make(context).load('a.mp3')
    clip.start(() => {})
    clip.start(() => {}, { rate: 1.6 })
    expect(context.sources.map((source) => source.playbackRate.value)).toEqual([1, 1.6])
  })

  it('stops at once, and a cut clip does not report an end', async () => {
    const context = fakeContext()
    const ended = vi.fn()
    const stop = (await make(context).load('a.mp3')).start(ended)
    stop()
    expect(context.sources[0]).toMatchObject({ stopped: true, connected: false })
    expect(ended).not.toHaveBeenCalled()
  })

  it('wakes a sleeping audio context', async () => {
    const context = fakeContext({ state: 'suspended' })
    const clip = await make(context).load('a.mp3')
    expect(context.resume).toHaveBeenCalled()
    expect(() => clip.start(() => {})).not.toThrow()
  })

  it('refuses when the audio context stays asleep', async () => {
    await expect(make(fakeContext({ state: 'suspended', wakes: false })).load('a.mp3')).rejects.toThrow()
  })

  it('refuses to start a clip when the audio context fell asleep after loading', async () => {
    const context = fakeContext()
    const clip = await make(context).load('a.mp3')
    context.state = 'interrupted'
    expect(() => clip.start(() => {})).toThrow()
    expect(context.sources).toHaveLength(0)
  })

  it('refuses a file that is missing or broken', async () => {
    const missing = vi.fn(async () => ({ ok: false, status: 404, arrayBuffer: async () => 'a page' }))
    await expect(make(fakeContext(), { fetchFile: missing }).load('a.mp3')).rejects.toThrow('404')
    const broken = vi.fn(async () => ({ ok: true, status: 200, arrayBuffer: async () => 'garbage' }))
    await expect(make(fakeContext(), { fetchFile: broken }).load('a.mp3')).rejects.toThrow()
  })

  it('tries a file again after a failure', async () => {
    const fetchFile = fakeFetch()
    fetchFile.mockRejectedValueOnce(new Error('offline'))
    const player = make(fakeContext(), { fetchFile })
    await expect(player.load('a.mp3')).rejects.toThrow('offline')
    await expect(player.load('a.mp3')).resolves.toMatchObject({ seconds: 1.5 })
  })

  it('keeps only the few clips used last', async () => {
    const fetchFile = fakeFetch()
    const player = make(fakeContext(), { fetchFile, keep: 2 })
    await player.load('a.mp3')
    await player.load('b.mp3')
    await player.load('a.mp3')
    expect(fetchFile).toHaveBeenCalledTimes(2)
    // The third clip pushes out b, which was used the longest ago.
    await player.load('c.mp3')
    await player.load('a.mp3')
    expect(fetchFile).toHaveBeenCalledTimes(3)
    await player.load('b.mp3')
    expect(fetchFile).toHaveBeenCalledTimes(4)
  })
})
