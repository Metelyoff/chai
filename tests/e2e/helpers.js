import { expect } from '@playwright/test'

/**
 * Replace the browser's speech engine with a silent one that writes down what it was asked to say.
 * `langs` is the list of voices the pretend device has.
 *
 * @param {import('@playwright/test').Page} page
 * @param {string[]} [langs]
 */
export async function stubSpeech(page, langs = ['uk-UA', 'en-GB', 'en-US', 'cs-CZ']) {
  await page.addInitScript((initial) => {
    /** @type {{ text: string, lang: string }[]} */
    const spoken = []
    let voices = initial
    /** @type {Set<() => void>} */
    const listeners = new Set()
    class Utterance {
      /** @param {string} text */
      constructor(text) {
        this.text = text
        this.lang = ''
        this.voice = null
        this.rate = 1
        this.volume = 1
      }
    }
    const synth = {
      speaking: false,
      pending: false,
      getVoices: () => voices.map((lang) => ({ lang, name: lang, voiceURI: lang, localService: true, default: false })),
      /** @param {any} utterance */
      speak(utterance) {
        if (utterance.volume === 0) return
        spoken.push({ text: utterance.text, lang: utterance.lang })
        setTimeout(() => {
          utterance.onstart?.({})
          setTimeout(() => utterance.onend?.({}), 5)
        }, 0)
      },
      cancel() {},
      resume() {},
      pause() {},
      /** @param {string} type @param {() => void} listener */
      addEventListener(type, listener) {
        if (type === 'voiceschanged') listeners.add(listener)
      },
      /** @param {string} _type @param {() => void} listener */
      removeEventListener(_type, listener) {
        listeners.delete(listener)
      },
    }
    Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true })
    Object.assign(window, {
      SpeechSynthesisUtterance: Utterance,
      __spoken: spoken,
      /** @param {string[]} next */
      __setVoices(next) {
        voices = next
        listeners.forEach((listener) => listener())
      },
    })
  }, langs)
}

/**
 * The pretend device finishes loading its voices, the way real ones do a moment after the page opens.
 * @param {import('@playwright/test').Page} page
 * @param {string[]} langs
 */
export function setVoices(page, langs) {
  return page.evaluate((next) => /** @type {any} */ (window).__setVoices(next), langs)
}

/**
 * Start from a clean device that already chose a language.
 * Runs once per test: a reload inside the test keeps what the app saved.
 *
 * @param {import('@playwright/test').Page} page
 * @param {'uk' | 'en' | 'cs'} lang
 */
export async function useLang(page, lang) {
  await page.addInitScript((chosen) => {
    if (localStorage.getItem('chai:v1')) return
    localStorage.setItem('chai:v1', JSON.stringify({ v: 1, settings: { sound: true, lang: chosen }, langs: {} }))
  }, lang)
}

/** Everything the app said so far. @param {import('@playwright/test').Page} page @returns {Promise<{ text: string, lang: string }[]>} */
export function spoken(page) {
  return page.evaluate(() => /** @type {any} */ (window).__spoken)
}

/** The texts of everything the app said so far. @param {import('@playwright/test').Page} page */
export async function spokenTexts(page) {
  return (await spoken(page)).map((phrase) => phrase.text)
}

/**
 * Collect what must never happen: script errors and console errors.
 * @param {import('@playwright/test').Page} page
 */
export function watchErrors(page) {
  /** @type {string[]} */
  const errors = []
  page.on('pageerror', (error) => errors.push(String(error)))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  return errors
}

/**
 * Tap the tile the lesson is waiting for (test mode publishes it in `data-expected`)
 * and wait until the lesson has moved on.
 * @param {import('@playwright/test').Page} page
 */
export async function answerRight(page) {
  const stage = page.locator('.stage')
  await expect(stage).toHaveAttribute('data-expected', /.+/)
  const question = await stage.getAttribute('data-q')
  const expected = await stage.getAttribute('data-expected')
  const tile = page.locator(`.tile[data-value="${expected}"]:not([data-done])`)
  // A tile that glows as a hint pulses for ever, and Playwright waits for a target to hold still.
  const pulsing = (await tile.getAttribute('data-hint')) !== null
  await tile.click({ force: pulsing })
  await expect
    .poll(async () => {
      const [q, state] = await Promise.all([stage.getAttribute('data-q'), stage.getAttribute('data-state')])
      return q !== question || state === 'won'
    })
    .toBe(true)
}

/**
 * Play the lesson on screen to its end, answering everything right.
 * @param {import('@playwright/test').Page} page
 */
export async function playToWin(page) {
  const stage = page.locator('.stage')
  for (let i = 0; i < 120; i++) {
    if ((await stage.getAttribute('data-state')) === 'won') return
    await answerRight(page)
  }
  throw new Error('The lesson did not end after 120 answers')
}
