import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createVoice } from '../../src/engine/voice.js'

class FakeUtterance {
  /** @param {string} text */
  constructor(text) {
    this.text = text
    this.lang = ''
    /** @type {{ lang: string, name: string } | null} */
    this.voice = null
    this.rate = 1
    this.pitch = 1
    /** @type {null | (() => void)} */
    this.onstart = null
    /** @type {null | (() => void)} */
    this.onend = null
    /** @type {null | ((e: { error: string }) => void)} */
    this.onerror = null
  }
}

/**
 * @param {{ langs?: string[], behaviour?: 'ok' | 'silent' | 'error', error?: string }} [options]
 */
function fakeSynth({ langs = ['uk-UA', 'en-GB', 'en-US', 'cs-CZ'], behaviour = 'ok', error = 'synthesis-failed' } = {}) {
  /** @type {FakeUtterance[]} */
  const spoken = []
  /** @type {FakeUtterance | null} */
  let current = null
  const synth = {
    speaking: false,
    pending: false,
    spoken,
    voices: langs.map((lang) => ({ lang, name: `voice ${lang}`, localService: true, default: false })),
    getVoices() {
      return this.voices
    },
    /** @param {FakeUtterance} u */
    speak(u) {
      spoken.push(u)
      current = u
      if (behaviour === 'silent') return
      this.speaking = true
      setTimeout(() => {
        if (current !== u) return
        if (behaviour === 'error') {
          this.speaking = false
          u.onerror?.({ error })
          return
        }
        u.onstart?.()
        setTimeout(() => {
          if (current !== u) return
          this.speaking = false
          u.onend?.()
        }, 400)
      }, 10)
    },
    cancel() {
      const u = current
      current = null
      this.speaking = false
      u?.onerror?.({ error: 'interrupted' })
    },
    resume() {},
    addEventListener() {},
  }
  return synth
}

/** @param {ReturnType<typeof fakeSynth> | undefined} synth @param {object} [extra] */
function make(synth, extra = {}) {
  return createVoice({
    synth: /** @type {any} */ (synth),
    Utterance: /** @type {any} */ (synth ? FakeUtterance : undefined),
    enabled: () => true,
    ...extra,
  })
}

describe('voice', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('speaks in the right language and resolves when the phrase ends', async () => {
    const synth = fakeSynth()
    const voice = make(synth)
    const done = voice.say('cs', 'Najdi číslo sedm')
    await vi.advanceTimersByTimeAsync(1000)
    await expect(done).resolves.toBe(true)
    expect(synth.spoken[0].text).toBe('Najdi číslo sedm')
    expect(synth.spoken[0].lang).toBe('cs-CZ')
    expect(synth.spoken[0].voice?.lang).toBe('cs-CZ')
  })

  it('joins the parts of a phrase', async () => {
    const synth = fakeSynth()
    const voice = make(synth)
    const done = voice.say('uk', ['Це ', { key: 'numbers-6', text: 'шість' }, '. Шукай ', { text: "дев'ять" }, '.'])
    await vi.advanceTimersByTimeAsync(1000)
    await done
    expect(synth.spoken[0].text).toBe("Це шість. Шукай дев'ять.")
  })

  it('never hangs when the engine stays silent', async () => {
    const voice = make(fakeSynth({ behaviour: 'silent' }))
    const done = voice.say('uk', 'Знайди число сім')
    await vi.advanceTimersByTimeAsync(20_000)
    await expect(done).resolves.toBe(false)
  })

  it('knows when the device has no voice for a language, and does not try', async () => {
    const synth = fakeSynth({ langs: ['en-US'] })
    const voice = make(synth)
    expect(voice.status('uk')).toBe('none')
    expect(voice.canSpeak('uk')).toBe(false)
    expect(voice.status('en')).toBe('ok')
    await expect(voice.say('uk', 'Знайди число сім')).resolves.toBe(false)
    expect(synth.spoken).toHaveLength(0)
  })

  it('falls back from British to American English', async () => {
    const synth = fakeSynth({ langs: ['en-US', 'uk-UA'] })
    const voice = make(synth)
    const done = voice.say('en', 'Find number seven')
    await vi.advanceTimersByTimeAsync(1000)
    await done
    expect(synth.spoken[0].voice?.lang).toBe('en-US')
    expect(synth.spoken[0].lang).toBe('en-US')
  })

  it('treats an empty voice list as "unknown" and learns from a failure', async () => {
    const synth = fakeSynth({ langs: [], behaviour: 'error', error: 'language-unavailable' })
    const voice = make(synth)
    const changes = vi.fn()
    voice.onChange(changes)
    expect(voice.status('cs')).toBe('unknown')
    expect(voice.canSpeak('cs')).toBe(true)
    const done = voice.say('cs', 'Najdi číslo sedm')
    await vi.advanceTimersByTimeAsync(1000)
    await expect(done).resolves.toBe(false)
    expect(voice.status('cs')).toBe('none')
    expect(changes).toHaveBeenCalled()
  })

  it('marks an unknown language as missing when nothing starts at all', async () => {
    const voice = make(fakeSynth({ langs: [], behaviour: 'silent' }))
    const done = voice.say('uk', 'Знайди число сім')
    await vi.advanceTimersByTimeAsync(20_000)
    await done
    expect(voice.status('uk')).toBe('none')
  })

  it('has no voice at all without speech synthesis', async () => {
    const voice = make(undefined)
    expect(voice.status('en')).toBe('none')
    await expect(voice.say('en', 'Hello')).resolves.toBe(false)
  })

  it('stays quiet when sound is switched off', async () => {
    const synth = fakeSynth()
    const voice = make(synth, { enabled: () => false })
    expect(voice.canSpeak('uk')).toBe(false)
    await expect(voice.say('uk', 'Знайди число сім')).resolves.toBe(false)
    expect(synth.spoken).toHaveLength(0)
  })

  it('cuts the previous phrase short when a new one starts', async () => {
    const synth = fakeSynth()
    const voice = make(synth)
    const first = voice.say('uk', 'Знайди число сім')
    await vi.advanceTimersByTimeAsync(50)
    const second = voice.say('uk', 'Це шість')
    await vi.advanceTimersByTimeAsync(2000)
    await expect(first).resolves.toBe(false)
    await expect(second).resolves.toBe(true)
    expect(voice.status('uk')).toBe('ok')
  })

  it('plays recorded clips instead of the synthesiser when every part has one', async () => {
    const synth = fakeSynth()
    const playClip = vi.fn(() => Promise.resolve())
    const voice = make(synth, { clips: { 'uk/find': 'find.m4a', 'uk/num-7': 'seven.m4a' }, playClip })
    await expect(
      voice.say('uk', [
        { key: 'find', text: 'Знайди число ' },
        { key: 'num-7', text: 'сім' },
        { text: '.' },
      ]),
    ).resolves.toBe(true)
    expect(playClip.mock.calls.map((call) => /** @type {any} */ (call)[0])).toEqual(['find.m4a', 'seven.m4a'])
    expect(synth.spoken).toHaveLength(0)
  })
})
