import { LANGS } from './i18n.js'
import { sentenceId, splitSentences } from './sentences.js'

/** @typedef {import('./i18n.js').Lang} Lang */
/** @typedef {string | import('./i18n.js').Part} Part a piece of a phrase */
/** @typedef {'ok' | 'none' | 'unknown'} VoiceStatus */

/** Errors that say nothing about whether the device can speak the language. */
const HARMLESS_ERRORS = ['interrupted', 'canceled', 'not-allowed']
/** Some engines drop a phrase that is queued right after a cancel. */
const AFTER_CANCEL_MS = 60
/** A phrase that has not started by now is not going to. */
const START_TIMEOUT_MS = 3000
/** Recordings that are not ready by now lose their turn to the synthesiser. */
const LOAD_TIMEOUT_MS = 2500
/** The breath between two recorded sentences. */
const BREATH_MS = 170
/** The gap before a phrase is said once more. */
const REPEAT_GAP_MS = 120
/** How much longer than its length a recording may take before it counts as stuck. */
const CLIP_GRACE_MS = 1500

/** Marks in the name or the address of a voice, from the worst kind to the best; no mark is `PLAIN`. */
const VOICE_MARKS = [
  { quality: 0, mark: /espeak|eloquence/i },
  { quality: 1, mark: /compact/i },
  { quality: 3, mark: /enhanced|premium|natural|neural|siri|wavenet/i },
]
const PLAIN = 2

/** @param {SpeechSynthesisVoice} voice */
const qualityOf = ({ name, voiceURI }) =>
  VOICE_MARKS.find(({ mark }) => mark.test(`${name} ${voiceURI}`))?.quality ?? PLAIN

/** @param {string} tag */
const normalise = (tag) => tag.replace('_', '-').toLowerCase()

/**
 * The spoken voice of the app.
 *
 * The one promise that matters: `say` always resolves, whatever the device does. Speech engines on
 * tablets go silent without any event, so a lesson must never wait for one without a timer.
 *
 * A phrase is played from recordings when every sentence of it has one; otherwise the device's
 * synthesiser says all of it. Two voices never meet inside one phrase.
 *
 * @param {object} deps
 * @param {SpeechSynthesis | undefined} deps.synth
 * @param {typeof SpeechSynthesisUtterance | undefined} deps.Utterance
 * @param {() => boolean} deps.enabled the parent's sound switch
 * @param {Record<string, string>} [deps.clips] `"<lang>/<sentenceId>"` → URL of a recording
 * @param {import('./clip-player.js').ClipPlayer} [deps.player] plays the recordings; without it they are not used
 * @param {number} [deps.speed] above 1 shortens the safety timers (test mode)
 */
export function createVoice({ synth, Utterance, enabled, clips = {}, player, speed = 1 }) {
  /** Languages the app has recordings for. */
  const recorded = new Set(player ? Object.keys(clips).map((key) => key.split('/')[0]) : [])
  /** Languages that turned out not to work on this device. @type {Set<Lang>} */
  const failed = new Set()
  /** Languages whose recordings could not be played the last time they were tried. @type {Set<Lang>} */
  const mute = new Set()
  /** @type {Set<() => void>} */
  const listeners = new Set()
  /** Stops whatever is being said now and settles its promise. @type {null | (() => void)} */
  let stopCurrent = null
  let generation = 0
  let unlocked = false

  const emit = () => listeners.forEach((listener) => listener())

  /** @param {Lang} lang */
  function markFailed(lang) {
    if (failed.has(lang)) return
    failed.add(lang)
    emit()
  }

  /**
   * The best voice of the device. One stored on the device comes before any that speaks through a
   * server: nothing leaves the device at play time, and it keeps working offline. Then by quality,
   * then by the order of the language's tags.
   * @param {Lang} lang @returns {SpeechSynthesisVoice | undefined}
   */
  function findVoice(lang) {
    const tags = (LANGS.find((entry) => entry.id === lang)?.tags ?? []).map(normalise)
    /** @param {SpeechSynthesisVoice} voice */
    const tagRank = (voice) => {
      const index = tags.indexOf(normalise(voice.lang))
      return index < 0 ? tags.length : index
    }
    return (synth?.getVoices() ?? [])
      .filter((voice) => normalise(voice.lang).split('-')[0] === lang)
      .sort(
        (a, b) =>
          Number(b.localService) - Number(a.localService) || qualityOf(b) - qualityOf(a) || tagRank(a) - tagRank(b),
      )[0]
  }

  /** What the device's own synthesiser can do. @param {Lang} lang @returns {VoiceStatus} */
  function deviceStatus(lang) {
    if (!synth || !Utterance || failed.has(lang)) return 'none'
    // Android often reports an empty list and still speaks; only a real attempt can tell.
    if (synth.getVoices().length === 0) return 'unknown'
    return findVoice(lang) ? 'ok' : 'none'
  }

  /**
   * Recordings speak for a language while they play. When they stop playing (the files did not come,
   * the sound of the device is asleep), the device answers for it, so a lesson shows its task on
   * screen instead of staying silent.
   * @param {Lang} lang @returns {VoiceStatus}
   */
  const status = (lang) => (recorded.has(lang) && !mute.has(lang) ? 'ok' : deviceStatus(lang))

  /** @param {Lang} lang @param {boolean} played */
  function noteRecordings(lang, played) {
    if (mute.has(lang) !== played) return
    if (played) mute.delete(lang)
    else mute.add(lang)
    emit()
  }

  /**
   * A phrase the engine was slow with can still be in it after its promise settled, and nothing
   * remembers it then. Whatever speaks next, or `stop`, clears it out first.
   */
  function hushSynth() {
    if (synth && (synth.speaking || synth.pending)) synth.cancel()
  }

  /**
   * @param {Lang} lang
   * @param {string} text
   * @param {number} token
   * @param {boolean} afterCancel another phrase was cut short a moment ago
   * @returns {Promise<boolean>}
   */
  function speak(lang, text, token, afterCancel) {
    return new Promise((resolve) => {
      const wasUnknown = deviceStatus(lang) === 'unknown'
      if (!synth || !Utterance || deviceStatus(lang) === 'none') return resolve(false)
      const utterance = new Utterance(text)
      const voice = findVoice(lang)
      if (voice) utterance.voice = voice
      utterance.lang = voice?.lang.replace('_', '-') ?? LANGS.find((entry) => entry.id === lang)?.tags[0] ?? lang
      utterance.rate = 0.85
      let started = false
      let settled = false

      /** @param {boolean} spoken */
      const finish = (spoken) => {
        if (settled) return
        settled = true
        clearTimeout(startTimer)
        clearTimeout(endTimer)
        if (stopCurrent === stop) stopCurrent = null
        resolve(spoken)
      }
      const stop = () => {
        finish(false)
        synth.cancel()
      }
      const startTimer = setTimeout(() => {
        if (started) return
        if (wasUnknown) markFailed(lang)
        finish(false)
        // Given up on, so it must not start a moment later over whatever is said next.
        synth.cancel()
      }, START_TIMEOUT_MS / speed)
      const endTimer = setTimeout(() => finish(started), (4000 + text.length * 120) / speed)

      utterance.onstart = () => {
        started = true
      }
      utterance.onend = () => finish(true)
      utterance.onerror = (event) => {
        if (!settled && !HARMLESS_ERRORS.includes(event.error)) markFailed(lang)
        finish(false)
      }

      stopCurrent = stop
      const begin = () => {
        if (settled || token !== generation) return finish(false)
        try {
          synth.resume()
          synth.speak(utterance)
        } catch {
          finish(false)
        }
      }
      if (afterCancel || synth.speaking || synth.pending) {
        synth.cancel()
        setTimeout(begin, AFTER_CANCEL_MS / speed)
      } else {
        begin()
      }
    })
  }

  /**
   * Play the recordings of a phrase one after another. They are all loaded before the first one
   * starts, so a missing file is known while the synthesiser can still say the whole phrase.
   *
   * @param {import('./clip-player.js').ClipPlayer} from
   * @param {string[]} urls
   * @param {number} rate
   * @param {number} times
   * @returns {Promise<'spoken' | 'cut' | 'unplayable'>} `unplayable`: nothing was heard yet
   */
  function playClips(from, urls, rate, times) {
    return new Promise((resolve) => {
      let settled = false
      let heard = false
      let silence = () => {}
      /** @type {ReturnType<typeof setTimeout> | undefined} */
      let timer

      /** @param {'spoken' | 'cut' | 'unplayable'} outcome */
      const finish = (outcome) => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        silence()
        if (stopCurrent === stop) stopCurrent = null
        resolve(outcome)
      }
      const stop = () => finish('cut')
      const fail = () => finish(heard ? 'cut' : 'unplayable')

      /** @param {import('./clip-player.js').Clip[]} clips @param {number} index */
      const playFrom = (clips, index) => {
        if (settled) return
        const clip = clips[index]
        timer = setTimeout(fail, ((clip.seconds * 1000) / rate + CLIP_GRACE_MS) / speed)
        try {
          silence = clip.start(
            () => {
              if (settled) return
              clearTimeout(timer)
              if (index === clips.length - 1) return finish('spoken')
              const gap = (index + 1) % urls.length === 0 ? REPEAT_GAP_MS : BREATH_MS
              timer = setTimeout(() => playFrom(clips, index + 1), gap / speed)
            },
            { rate },
          )
          heard = true
        } catch {
          fail()
        }
      }

      stopCurrent = stop
      timer = setTimeout(fail, LOAD_TIMEOUT_MS / speed)
      Promise.all(urls.map((url) => from.load(url))).then((clips) => {
        clearTimeout(timer)
        playFrom(Array(times).fill(clips).flat(), 0)
      }, fail)
    })
  }

  /**
   * The synthesiser says the phrase `times` in a row.
   * @param {Lang} lang @param {string} text @param {number} token @param {boolean} afterCancel
   * @param {number} times @returns {Promise<boolean>}
   */
  async function speakTimes(lang, text, token, afterCancel, times) {
    let spoken = await speak(lang, text, token, afterCancel)
    for (let said = 1; spoken && said < times; said++) {
      await new Promise((resolve) => setTimeout(resolve, REPEAT_GAP_MS / speed))
      spoken = token === generation && (await speak(lang, text, token, false))
    }
    return spoken
  }

  return {
    status,

    /** False when the child would hear nothing: no voice for the language, or sound is off. @param {Lang} lang */
    canSpeak(lang) {
      return enabled() && status(lang) !== 'none'
    },

    /**
     * Say a phrase, cutting short whatever was being said.
     * @param {Lang} lang
     * @param {Part | Part[]} phrase
     * @param {object} [options]
     * @param {number} [options.rate] how fast recordings play; above 1 is also higher. The synthesiser
     *   never stands in at another rate than 1: the phrase then stays unsaid.
     * @param {number} [options.times] how many times in a row
     * @returns {Promise<boolean>} true when it was spoken to the end; never rejects, never hangs
     */
    say(lang, phrase, { rate = 1, times = 1 } = {}) {
      // A rate of nothing or a count of none would leave the promise waiting for a clip that never ends.
      if (!(rate > 0)) rate = 1
      times = Math.max(1, Math.floor(times) || 1)
      const token = ++generation
      const afterCancel = stopCurrent !== null
      stopCurrent?.()
      stopCurrent = null
      if (!enabled()) return Promise.resolve(false)

      // Parts carry their own spaces ("Це " + "шість" + ". А шукаємо " + …), so they join as they are.
      const text = (Array.isArray(phrase) ? phrase : [phrase])
        .map((part) => (typeof part === 'string' ? part : part.text))
        .join('')
        .replace(/\s+/g, ' ')
        .trim()
      if (!text) return Promise.resolve(false)

      const urls = splitSentences(text).map((sentence) => clips[`${lang}/${sentenceId(sentence)}`])
      if (player && urls.length > 0 && urls.every(Boolean)) {
        hushSynth()
        return playClips(player, urls, rate, times).then((outcome) => {
          if (outcome === 'spoken') noteRecordings(lang, true)
          if (outcome !== 'unplayable') return outcome === 'spoken'
          noteRecordings(lang, false)
          if (rate !== 1 || token !== generation || !enabled()) return false
          return speakTimes(lang, text, token, afterCancel, times)
        })
      }
      if (rate !== 1) {
        hushSynth()
        return Promise.resolve(false)
      }
      // A sentence without a recording, in a language that counts as speaking: the device has to say it.
      if (recorded.has(lang) && deviceStatus(lang) === 'none') noteRecordings(lang, false)
      return speakTimes(lang, text, token, afterCancel, times)
    },

    stop() {
      generation++
      stopCurrent?.()
      stopCurrent = null
      hushSynth()
    },

    /** iOS lets a page speak only after a first phrase started by a touch. Call from that touch. */
    unlock() {
      if (unlocked || !synth || !Utterance) return
      unlocked = true
      const silent = new Utterance(' ')
      silent.volume = 0
      synth.speak(silent)
    },

    /** Voices load late on some devices; the menu redraws its flags on change. @param {() => void} listener */
    onChange(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },

    /** Start listening for the device's voice list. */
    watch() {
      synth?.addEventListener?.('voiceschanged', emit)
    },
  }
}

/** @typedef {ReturnType<typeof createVoice>} Voice */
