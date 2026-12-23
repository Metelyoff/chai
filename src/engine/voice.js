import { LANGS } from './i18n.js'

/** @typedef {import('./i18n.js').Lang} Lang */
/** @typedef {string | { key?: string, text: string }} Part a piece of a phrase; `key` names its recorded clip */
/** @typedef {'ok' | 'none' | 'unknown'} VoiceStatus */

/** Errors that say nothing about whether the device can speak the language. */
const HARMLESS_ERRORS = ['interrupted', 'canceled', 'not-allowed']
/** Some engines drop a phrase that is queued right after a cancel. */
const AFTER_CANCEL_MS = 60
/** A phrase that has not started by now is not going to. */
const START_TIMEOUT_MS = 3000

/** @param {string} tag */
const normalise = (tag) => tag.replace('_', '-').toLowerCase()

/**
 * The spoken voice of the app.
 *
 * The one promise that matters: `say` always resolves, whatever the device does. Speech engines on
 * tablets go silent without any event, so a lesson must never wait for one without a timer.
 *
 * Recorded clips win over the synthesiser when every part of a phrase has one.
 *
 * @param {object} deps
 * @param {SpeechSynthesis | undefined} deps.synth
 * @param {typeof SpeechSynthesisUtterance | undefined} deps.Utterance
 * @param {() => boolean} deps.enabled the parent's sound switch
 * @param {Record<string, string>} [deps.clips] `"uk/num-7"` → URL of a recording
 * @param {(url: string) => Promise<void>} [deps.playClip]
 * @param {number} [deps.speed] above 1 shortens the safety timers (test mode)
 */
export function createVoice({ synth, Utterance, enabled, clips = {}, playClip, speed = 1 }) {
  /** Languages that turned out not to work on this device. @type {Set<Lang>} */
  const failed = new Set()
  /** @type {Set<() => void>} */
  const listeners = new Set()
  /** Stops whatever is being said now and settles its promise. @type {null | (() => void)} */
  let stopCurrent = null
  let generation = 0
  let unlocked = false
  /** @type {HTMLAudioElement | null} */
  let audio = null

  const emit = () => listeners.forEach((listener) => listener())

  /** @param {Lang} lang */
  function markFailed(lang) {
    if (failed.has(lang)) return
    failed.add(lang)
    emit()
  }

  /** @param {Lang} lang @returns {SpeechSynthesisVoice | undefined} */
  function findVoice(lang) {
    const voices = synth?.getVoices() ?? []
    const tags = LANGS.find((entry) => entry.id === lang)?.tags ?? []
    /** Voices stored on the device keep working offline. @param {SpeechSynthesisVoice[]} list */
    const best = (list) => list.find((voice) => voice.localService) ?? list[0]
    for (const tag of tags) {
      const exact = best(voices.filter((voice) => normalise(voice.lang) === tag.toLowerCase()))
      if (exact) return exact
    }
    return best(voices.filter((voice) => normalise(voice.lang).split('-')[0] === lang))
  }

  /** @param {Lang} lang @returns {VoiceStatus} */
  function status(lang) {
    if (!synth || !Utterance || failed.has(lang)) return 'none'
    // Android often reports an empty list and still speaks; only a real attempt can tell.
    if (synth.getVoices().length === 0) return 'unknown'
    return findVoice(lang) ? 'ok' : 'none'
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
      if (!synth || !Utterance) return resolve(false)
      const wasUnknown = status(lang) === 'unknown'
      const utterance = new Utterance(text)
      const voice = findVoice(lang)
      if (voice) utterance.voice = voice
      utterance.lang = voice?.lang.replace('_', '-') ?? LANGS.find((entry) => entry.id === lang)?.tags[0] ?? lang
      utterance.rate = 0.9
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
        synth.resume()
        synth.speak(utterance)
      }
      if (afterCancel || synth.speaking || synth.pending) {
        synth.cancel()
        setTimeout(begin, AFTER_CANCEL_MS / speed)
      } else {
        begin()
      }
    })
  }

  /** @param {string} url @returns {Promise<void>} */
  function playAudio(url) {
    return new Promise((resolve) => {
      const element = new Audio(url)
      audio = element
      element.onended = element.onerror = () => resolve()
      element.play().catch(() => resolve())
    })
  }

  /** @param {string[]} urls @param {number} token @returns {Promise<boolean>} */
  async function playClips(urls, token) {
    let stopped = false
    stopCurrent = () => {
      stopped = true
      audio?.pause()
    }
    for (const url of urls) {
      if (stopped || token !== generation) return false
      /** @type {ReturnType<typeof setTimeout> | undefined} */
      let timer
      const guard = new Promise((resolve) => {
        timer = setTimeout(resolve, 8000 / speed)
      })
      await Promise.race([(playClip ?? playAudio)(url), guard])
      clearTimeout(timer)
    }
    return !stopped && token === generation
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
     * @returns {Promise<boolean>} true when it was spoken to the end; never rejects, never hangs
     */
    say(lang, phrase) {
      const token = ++generation
      const afterCancel = stopCurrent !== null
      stopCurrent?.()
      stopCurrent = null
      if (!enabled()) return Promise.resolve(false)

      const parts = (Array.isArray(phrase) ? phrase : [phrase]).map((part) =>
        typeof part === 'string' ? { key: undefined, text: part } : part,
      )
      // Parts carry their own spaces ("Це " + "шість" + ". Шукай " + …), so they join as they are.
      const text = parts
        .map((part) => part.text)
        .join('')
        .replace(/\s+/g, ' ')
        .trim()
      if (!text) return Promise.resolve(false)

      // Punctuation between two recordings needs no recording of its own.
      const voiced = parts.filter((part) => /\p{L}|\d/u.test(part.text))
      const urls = voiced.map((part) => (part.key ? clips[`${lang}/${part.key}`] : undefined))
      if (urls.length > 0 && urls.every((url) => url !== undefined)) {
        return playClips(/** @type {string[]} */ (urls), token)
      }

      if (status(lang) === 'none') return Promise.resolve(false)
      return speak(lang, text, token, afterCancel)
    },

    stop() {
      generation++
      stopCurrent?.()
      stopCurrent = null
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
