import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { sentenceId } from '../../src/engine/sentences.js'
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
    /** @type {{ lang: string, name: string, localService: boolean, default: boolean, voiceURI?: string }[]} */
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

/**
 * Recordings for these sentences. The "URL" is the sentence itself, so a test reads what was played.
 * @param {string} lang @param {string[]} sentences
 */
const recordings = (lang, sentences) =>
  Object.fromEntries(sentences.map((sentence) => [`${lang}/${sentenceId(sentence)}`, sentence]))

/**
 * A player whose clips last a second.
 * @param {object} [options]
 * @param {(url: string) => Promise<void>} [options.loading] what loading a clip does before it is ready
 * @param {string[]} [options.broken] clips that load but refuse to start
 * @param {string[]} [options.endless] clips that start and never report their end
 */
function fakePlayer({ loading = async () => {}, broken = [], endless = [] } = {}) {
  /** @type {string[]} */
  const loaded = []
  /** @type {{ url: string, at: number }[]} */
  const started = []
  /** @type {string[]} */
  const cut = []
  /** @type {(number | undefined)[]} */
  const rates = []
  return {
    rates,
    loaded,
    started,
    cut,
    /** @param {string} url */
    async load(url) {
      loaded.push(url)
      await loading(url)
      return {
        seconds: 1,
        /** @param {() => void} onEnd @param {{ rate?: number }} [options] */
        start(onEnd, { rate } = {}) {
          if (broken.includes(url)) throw new Error('cannot start')
          started.push({ url, at: Date.now() })
          rates.push(rate)
          const timer = endless.includes(url) ? undefined : setTimeout(onEnd, 1000 / (rate ?? 1))
          return () => {
            clearTimeout(timer)
            cut.push(url)
          }
        },
      }
    },
  }
}

/** @param {ReturnType<typeof fakePlayer>} player */
const playedBy = (player) => player.started.map((clip) => clip.url)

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
    const done = voice.say('uk', ['Це ', { text: 'шість' }, '. А шукаємо ', { text: "дев'ять" }, '.'])
    await vi.advanceTimersByTimeAsync(1000)
    await done
    expect(synth.spoken[0].text).toBe("Це шість. А шукаємо дев'ять.")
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

  it('resolves even when the speech engine throws', async () => {
    const synth = fakeSynth()
    synth.speak = () => {
      throw new Error('engine is gone')
    }
    await expect(make(synth).say('uk', 'Знайди число сім')).resolves.toBe(false)
  })

  it('takes back a phrase the engine never started, so it cannot begin later over something else', async () => {
    const synth = fakeSynth({ behaviour: 'silent' })
    const cancel = vi.spyOn(synth, 'cancel')
    const done = make(synth).say('uk', 'Знайди число сім')
    await vi.advanceTimersByTimeAsync(3500)
    await expect(done).resolves.toBe(false)
    expect(cancel).toHaveBeenCalled()
  })

  it('stop also silences an engine that is still talking after its phrase was given up on', () => {
    const synth = fakeSynth()
    const voice = make(synth)
    const cancel = vi.spyOn(synth, 'cancel')
    synth.speaking = true
    voice.stop()
    expect(cancel).toHaveBeenCalledTimes(1)
  })

  it('speaks a little slower than normal', async () => {
    const synth = fakeSynth()
    const done = make(synth).say('uk', 'Знайди число сім')
    await vi.advanceTimersByTimeAsync(1000)
    await done
    expect(synth.spoken[0].rate).toBe(0.85)
  })
})

describe('the choice of a device voice', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  /**
   * The name of the voice that gets to speak.
   * @param {'uk' | 'en' | 'cs'} lang
   * @param {{ lang: string, name: string, voiceURI?: string, localService?: boolean }[]} voices
   */
  async function chosen(lang, voices) {
    const synth = fakeSynth()
    synth.voices = voices.map((voice) => ({ localService: true, default: false, ...voice }))
    const done = make(synth).say(lang, 'Hello')
    await vi.advanceTimersByTimeAsync(1000)
    await done
    return synth.spoken[0].voice?.name
  }

  it('prefers a voice marked as a better one, whatever its place in the list', async () => {
    for (const mark of ['Enhanced', 'Premium', 'Natural', 'Neural', 'Siri']) {
      const better = `Lesya (${mark})`
      expect(await chosen('uk', [{ lang: 'uk-UA', name: 'Lesya' }, { lang: 'uk-UA', name: better }])).toBe(better)
    }
  })

  it('reads the mark from the address of the voice too, where Apple keeps it', async () => {
    expect(
      await chosen('cs', [
        { lang: 'cs-CZ', name: 'Zuzana', voiceURI: 'com.apple.voice.compact.cs-CZ.Zuzana' },
        { lang: 'cs-CZ', name: 'Iveta', voiceURI: 'com.apple.voice.premium.cs-CZ.Iveta' },
      ]),
    ).toBe('Iveta')
  })

  it('prefers a voice on the device among equals', async () => {
    expect(
      await chosen('uk', [
        { lang: 'uk-UA', name: 'Online', localService: false },
        { lang: 'uk-UA', name: 'Local' },
      ]),
    ).toBe('Local')
  })

  it('prefers a voice on the device to a better one that speaks through a server', async () => {
    // Nothing leaves the device while the child plays, and the game has to work with no network.
    expect(
      await chosen('uk', [
        { lang: 'uk-UA', name: 'Polina Online (Natural)', localService: false },
        { lang: 'uk-UA', name: 'Lesya (compact)' },
      ]),
    ).toBe('Lesya (compact)')
  })

  it('takes a compact or eSpeak voice only when there is nothing better', async () => {
    expect(await chosen('uk', [{ lang: 'uk-UA', name: 'eSpeak Ukrainian' }, { lang: 'uk-UA', name: 'Lesya' }])).toBe('Lesya')
    expect(await chosen('en', [{ lang: 'en-GB', name: 'Daniel (compact)' }, { lang: 'en-US', name: 'Samantha' }])).toBe('Samantha')
    expect(await chosen('uk', [{ lang: 'uk-UA', name: 'eSpeak Ukrainian' }])).toBe('eSpeak Ukrainian')
  })

  it('prefers British English among equals', async () => {
    expect(await chosen('en', [{ lang: 'en-US', name: 'Samantha' }, { lang: 'en-GB', name: 'Daniel' }])).toBe('Daniel')
  })
})

describe('recorded voice', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  const hint = "Це шість. А шукаємо дев'ять."
  const hintSentences = ['Це шість.', "А шукаємо дев'ять."]
  const clips = recordings('uk', hintSentences)

  it('plays the recording of every sentence in order, with a short breath between them', async () => {
    const synth = fakeSynth()
    const player = fakePlayer()
    const done = make(synth, { clips, player }).say('uk', ['Це ', { text: 'шість' }, ". А шукаємо дев'ять."])
    await vi.advanceTimersByTimeAsync(3000)
    await expect(done).resolves.toBe(true)
    expect(playedBy(player)).toEqual(hintSentences)
    const breath = player.started[1].at - player.started[0].at - 1000
    expect(breath).toBeGreaterThanOrEqual(150)
    expect(breath).toBeLessThanOrEqual(200)
    expect(synth.spoken).toHaveLength(0)
  })

  it('never mixes two voices: one sentence without a recording sends the whole phrase to the synthesiser', async () => {
    const synth = fakeSynth()
    const player = fakePlayer()
    const done = make(synth, { clips: recordings('uk', ['Це шість.']), player }).say('uk', hint)
    await vi.advanceTimersByTimeAsync(1000)
    await expect(done).resolves.toBe(true)
    expect(synth.spoken.map((phrase) => phrase.text)).toEqual([hint])
    expect(player.loaded).toEqual([])
  })

  it('does not take the recording of another language', async () => {
    const synth = fakeSynth()
    const player = fakePlayer()
    const done = make(synth, { clips: recordings('en', ['Super!']), player }).say('cs', 'Super!')
    await vi.advanceTimersByTimeAsync(1000)
    await done
    expect(synth.spoken).toHaveLength(1)
    expect(player.loaded).toEqual([])
  })

  it('says the whole phrase with the synthesiser when any recording cannot be loaded', async () => {
    const synth = fakeSynth()
    const player = fakePlayer({
      loading: async (url) => {
        if (url === hintSentences[1]) throw new Error('404')
      },
    })
    const done = make(synth, { clips, player }).say('uk', hint)
    await vi.advanceTimersByTimeAsync(1000)
    await expect(done).resolves.toBe(true)
    expect(playedBy(player)).toEqual([])
    expect(synth.spoken.map((phrase) => phrase.text)).toEqual([hint])
  })

  it('does not wait for ever for a recording to load, and does not play it when it comes late', async () => {
    const synth = fakeSynth()
    const player = fakePlayer({ loading: () => new Promise((resolve) => setTimeout(resolve, 10_000)) })
    const done = make(synth, { clips, player }).say('uk', hint)
    await vi.advanceTimersByTimeAsync(5000)
    await expect(done).resolves.toBe(true)
    expect(synth.spoken).toHaveLength(1)
    await vi.advanceTimersByTimeAsync(20_000)
    expect(playedBy(player)).toEqual([])
  })

  it('falls back when the first recording refuses to start', async () => {
    const synth = fakeSynth()
    const player = fakePlayer({ broken: [hintSentences[0]] })
    const done = make(synth, { clips, player }).say('uk', hint)
    await vi.advanceTimersByTimeAsync(1000)
    await expect(done).resolves.toBe(true)
    expect(synth.spoken.map((phrase) => phrase.text)).toEqual([hint])
  })

  it('resolves false when neither the recording nor the device can speak', async () => {
    const player = fakePlayer({ loading: () => Promise.reject(new Error('404')) })
    await expect(make(undefined, { clips, player }).say('uk', hint)).resolves.toBe(false)
  })

  it('does not start again in another voice once a sentence was heard', async () => {
    const synth = fakeSynth()
    const player = fakePlayer({ broken: [hintSentences[1]] })
    const done = make(synth, { clips, player }).say('uk', hint)
    await vi.advanceTimersByTimeAsync(5000)
    await expect(done).resolves.toBe(false)
    expect(synth.spoken).toHaveLength(0)
  })

  it('gives up on a recording that never ends, and silences it', async () => {
    const synth = fakeSynth()
    const player = fakePlayer({ endless: [hintSentences[0]] })
    const done = make(synth, { clips, player }).say('uk', hint)
    await vi.advanceTimersByTimeAsync(10_000)
    await expect(done).resolves.toBe(false)
    expect(player.cut).toEqual([hintSentences[0]])
    expect(playedBy(player)).toEqual([hintSentences[0]])
    expect(synth.spoken).toHaveLength(0)
  })

  it('shortens its timers in test mode', async () => {
    const player = fakePlayer({ loading: () => new Promise(() => {}) })
    const done = make(undefined, { clips, player, speed: 20 }).say('uk', hint)
    const settled = vi.fn()
    done.then(settled)
    await vi.advanceTimersByTimeAsync(250)
    expect(settled).toHaveBeenCalledWith(false)
  })

  it('a newer phrase cuts the recording at once', async () => {
    const player = fakePlayer()
    const voice = make(fakeSynth(), { clips, player })
    const first = voice.say('uk', hint)
    await vi.advanceTimersByTimeAsync(300)
    const second = voice.say('uk', hintSentences[1])
    await expect(first).resolves.toBe(false)
    expect(player.cut).toEqual([hintSentences[0]])
    await vi.advanceTimersByTimeAsync(3000)
    await expect(second).resolves.toBe(true)
    expect(playedBy(player)).toEqual(hintSentences)
  })

  it('a recording cuts the synthesiser', async () => {
    const synth = fakeSynth()
    const player = fakePlayer()
    const voice = make(synth, { clips, player })
    const first = voice.say('uk', 'Немає запису')
    await vi.advanceTimersByTimeAsync(50)
    const second = voice.say('uk', hintSentences[0])
    await expect(first).resolves.toBe(false)
    expect(synth.speaking).toBe(false)
    await vi.advanceTimersByTimeAsync(2000)
    await expect(second).resolves.toBe(true)
  })

  it('stays silent after stop, also when the recording was still loading', async () => {
    const synth = fakeSynth()
    const player = fakePlayer({ loading: () => new Promise((resolve) => setTimeout(resolve, 100)) })
    const voice = make(synth, { clips, player })
    const done = voice.say('uk', hint)
    voice.stop()
    await expect(done).resolves.toBe(false)
    await vi.advanceTimersByTimeAsync(20_000)
    expect(playedBy(player)).toEqual([])
    expect(synth.spoken).toHaveLength(0)
  })

  it('stays silent after stop, also between two sentences', async () => {
    const player = fakePlayer()
    const voice = make(fakeSynth(), { clips, player })
    const done = voice.say('uk', hint)
    await vi.advanceTimersByTimeAsync(1050)
    voice.stop()
    await expect(done).resolves.toBe(false)
    await vi.advanceTimersByTimeAsync(20_000)
    expect(playedBy(player)).toEqual([hintSentences[0]])
  })

  it('does not fall back to the synthesiser after stop', async () => {
    const synth = fakeSynth()
    const player = fakePlayer({ loading: () => Promise.reject(new Error('404')) })
    const voice = make(synth, { clips, player })
    const done = voice.say('uk', hint)
    voice.stop()
    await vi.advanceTimersByTimeAsync(5000)
    await expect(done).resolves.toBe(false)
    expect(synth.spoken).toHaveLength(0)
  })

  it('can speak a language it has recordings for on a device without a voice for it', () => {
    const voice = make(fakeSynth({ langs: ['en-US'] }), { clips, player: fakePlayer() })
    expect(voice.status('uk')).toBe('ok')
    expect(voice.canSpeak('uk')).toBe(true)
    expect(voice.status('cs')).toBe('none')
    expect(make(undefined, { clips, player: fakePlayer() }).status('uk')).toBe('ok')
  })

  it('never starts a recording over an engine that is still talking', async () => {
    const synth = fakeSynth()
    const player = fakePlayer()
    const voice = make(synth, { clips, player })
    /** @type {string[]} */
    const order = []
    vi.spyOn(synth, 'cancel').mockImplementation(() => {
      order.push('engine silenced')
      synth.speaking = false
    })
    synth.speaking = true
    const done = voice.say('uk', hint)
    await vi.advanceTimersByTimeAsync(0)
    order.push(`recordings started: ${player.started.length}`)
    await vi.advanceTimersByTimeAsync(3000)
    await done
    expect(order[0]).toBe('engine silenced')
  })

  it('shows the task when one sentence has no recording and the device has no voice either', async () => {
    const voice = make(fakeSynth({ langs: ['en-US'] }), { clips: recordings('uk', ['Це шість.']), player: fakePlayer() })
    expect(voice.canSpeak('uk')).toBe(true)
    await expect(voice.say('uk', hint)).resolves.toBe(false)
    expect(voice.canSpeak('uk')).toBe(false)
  })

  it('admits that it cannot speak when the recordings fail on a device without a voice, so the task gets shown', async () => {
    const player = fakePlayer({ loading: () => Promise.reject(new Error('offline')) })
    const voice = make(fakeSynth({ langs: ['en-US'] }), { clips, player })
    const changed = vi.fn()
    voice.onChange(changed)
    expect(voice.canSpeak('uk')).toBe(true)
    await expect(voice.say('uk', hint)).resolves.toBe(false)
    expect(voice.status('uk')).toBe('none')
    expect(voice.canSpeak('uk')).toBe(false)
    expect(changed).toHaveBeenCalledTimes(1)
  })

  it('trusts its recordings again as soon as one phrase is heard to the end', async () => {
    let offline = true
    const player = fakePlayer({
      loading: async () => {
        if (offline) throw new Error('offline')
      },
    })
    const voice = make(fakeSynth({ langs: ['en-US'] }), { clips, player })
    await voice.say('uk', hint)
    offline = false
    const changed = vi.fn()
    voice.onChange(changed)
    const done = voice.say('uk', hint)
    await vi.advanceTimersByTimeAsync(3000)
    await expect(done).resolves.toBe(true)
    expect(voice.status('uk')).toBe('ok')
    expect(changed).toHaveBeenCalledTimes(1)
  })

  it('lets the device voice answer for a language while its recordings fail', async () => {
    const player = fakePlayer({ loading: () => Promise.reject(new Error('offline')) })
    const voice = make(fakeSynth(), { clips, player })
    const done = voice.say('uk', hint)
    await vi.advanceTimersByTimeAsync(1000)
    await expect(done).resolves.toBe(true)
    expect(voice.status('uk')).toBe('ok')
    expect(voice.canSpeak('uk')).toBe(true)
  })

  it('does not doubt its recordings because a phrase was cut short', async () => {
    const voice = make(fakeSynth({ langs: ['en-US'] }), { clips, player: fakePlayer() })
    const changed = vi.fn()
    voice.onChange(changed)
    const done = voice.say('uk', hint)
    voice.stop()
    await vi.advanceTimersByTimeAsync(5000)
    await expect(done).resolves.toBe(false)
    expect(voice.status('uk')).toBe('ok')
    expect(changed).not.toHaveBeenCalled()
  })

  it('plays nothing when sound is switched off', async () => {
    const player = fakePlayer()
    const voice = make(fakeSynth(), { clips, player, enabled: () => false })
    expect(voice.canSpeak('uk')).toBe(false)
    await expect(voice.say('uk', hint)).resolves.toBe(false)
    expect(player.loaded).toEqual([])
  })
})

describe('a phrase said faster or several times', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  const phrase = "Це шість. А шукаємо дев'ять."
  const sentences = ['Це шість.', "А шукаємо дев'ять."]
  const clips = recordings('uk', sentences)

  it('plays every recording at the asked rate', async () => {
    const player = fakePlayer()
    const done = make(fakeSynth(), { clips, player }).say('uk', phrase, { rate: 1.6 })
    await vi.advanceTimersByTimeAsync(3000)
    await expect(done).resolves.toBe(true)
    expect(player.rates).toEqual([1.6, 1.6])
  })

  it('plays the whole phrase the asked number of times, with a short gap between', async () => {
    const player = fakePlayer()
    const done = make(fakeSynth(), { clips, player }).say('uk', phrase, { times: 3 })
    await vi.advanceTimersByTimeAsync(10_000)
    await expect(done).resolves.toBe(true)
    expect(playedBy(player)).toEqual([...sentences, ...sentences, ...sentences])
    expect(player.started[2].at - player.started[1].at - 1000).toBe(120)
  })

  it('is cut short between two repeats', async () => {
    const player = fakePlayer()
    const voice = make(fakeSynth(), { clips, player })
    const done = voice.say('uk', sentences[0], { times: 3 })
    await vi.advanceTimersByTimeAsync(1050)
    voice.stop()
    await expect(done).resolves.toBe(false)
    await vi.advanceTimersByTimeAsync(10_000)
    expect(playedBy(player)).toEqual([sentences[0]])
  })

  it('gives a slowed recording the time it needs', async () => {
    const player = fakePlayer()
    const done = make(fakeSynth(), { clips, player }).say('uk', sentences[0], { rate: 0.25 })
    await vi.advanceTimersByTimeAsync(4100)
    await expect(done).resolves.toBe(true)
  })

  it('gives up on a fast recording that never ends sooner', async () => {
    const player = fakePlayer({ endless: [sentences[0]] })
    const settled = vi.fn()
    make(fakeSynth(), { clips, player }).say('uk', sentences[0], { rate: 2 }).then(settled)
    await vi.advanceTimersByTimeAsync(2100)
    expect(settled).toHaveBeenCalledWith(false)
  })

  it('shortens the gap in test mode', async () => {
    const player = fakePlayer()
    make(fakeSynth(), { clips, player, speed: 2 }).say('uk', sentences[0], { times: 2 })
    await vi.advanceTimersByTimeAsync(3000)
    expect(player.started[1].at - player.started[0].at - 1000).toBe(60)
  })

  it('never gives a phrase without a recording to the synthesiser at another rate', async () => {
    const synth = fakeSynth()
    const player = fakePlayer()
    const voice = make(synth, { clips, player })
    await expect(voice.say('uk', 'Немає запису', { rate: 1.6 })).resolves.toBe(false)
    await expect(make(synth).say('uk', phrase, { rate: 1.6 })).resolves.toBe(false)
    expect(synth.spoken).toHaveLength(0)
    expect(voice.status('uk')).toBe('ok')
  })

  it('cuts what was being said even when it has nothing to play at that rate', async () => {
    const player = fakePlayer()
    const voice = make(fakeSynth(), { clips, player })
    const first = voice.say('uk', phrase)
    await vi.advanceTimersByTimeAsync(300)
    await voice.say('uk', 'Немає запису', { rate: 1.6 })
    await expect(first).resolves.toBe(false)
    expect(player.cut).toEqual([sentences[0]])
  })

  it('stays silent when the recordings fail at another rate', async () => {
    const synth = fakeSynth()
    for (const player of [
      fakePlayer({ loading: () => Promise.reject(new Error('404')) }),
      fakePlayer({ broken: [sentences[0]] }),
    ]) {
      await expect(make(synth, { clips, player }).say('uk', phrase, { rate: 1.6 })).resolves.toBe(false)
    }
    expect(synth.spoken).toHaveLength(0)
  })

  it('lets the synthesiser repeat a phrase at the normal rate', async () => {
    const synth = fakeSynth()
    const done = make(synth).say('uk', 'Це шість', { times: 2 })
    await vi.advanceTimersByTimeAsync(3000)
    await expect(done).resolves.toBe(true)
    expect(synth.spoken.map((u) => u.text)).toEqual(['Це шість', 'Це шість'])
  })

  it('does not repeat with the synthesiser after stop', async () => {
    const synth = fakeSynth()
    const voice = make(synth)
    const done = voice.say('uk', 'Це шість', { times: 3 })
    await vi.advanceTimersByTimeAsync(450)
    voice.stop()
    await vi.advanceTimersByTimeAsync(3000)
    await expect(done).resolves.toBe(false)
    expect(synth.spoken).toHaveLength(1)
  })
})
