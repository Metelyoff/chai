import { readdirSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { spokenTexts, stubSpeech, useLang, watchErrors } from './helpers.js'

/*
 * The game speaks with its recordings; the voice of the device is only the spare.
 *
 * `?test=1&clips=1` keeps the recordings in play: a silent player notes which ones were started,
 * and the pretend synthesiser writes down every phrase that was left to it. A phrase lands there
 * when one of its sentences has no recording, so that list must stay empty.
 */

// One test per lesson file: a new lesson is listened to the moment its file exists.
const lessonIds = readdirSync(new URL('../../src/lessons', import.meta.url))
  .filter((name) => name.endsWith('.js'))
  .map((name) => name.replace(/\.js$/, ''))

/**
 * Play the lesson on screen to its end with mistakes on purpose: none, one, none, two (the second
 * one brings the stronger hint), and so on; now and then the task is asked for again.
 * @param {import('@playwright/test').Page} page
 */
async function playWithMistakes(page) {
  const stage = page.locator('.stage')
  for (let turn = 0; turn < 200; turn++) {
    if ((await stage.getAttribute('data-state')) === 'won') return
    if (!(await stage.getAttribute('data-expected'))) {
      await page.waitForTimeout(50)
      continue
    }
    for (let mistake = 0; mistake < [0, 1, 0, 2][turn % 4]; mistake++) {
      const expected = await stage.getAttribute('data-expected')
      const wrong = page.locator(`.tile:not([data-done]):not([data-value="${expected}"])`).first()
      if ((await wrong.count()) === 0) break
      await wrong.click({ force: true })
      // Taps are ignored for a moment after a mistake, and the scene may be moving a step back.
      await page.waitForTimeout(400)
    }
    if (turn % 5 === 2) await page.locator('.hud-btn--say').click({ force: true })
    // Asked for only now: where a mistake costs a step, something else is due after it.
    const due = await stage.getAttribute('data-expected')
    const question = await stage.getAttribute('data-q')
    if (!due) continue
    await page.locator(`.tile[data-value="${due}"]:not([data-done])`).first().click({ force: true, timeout: 3000 }).catch(() => {})
    await page
      .waitForFunction(
        (before) => {
          const node = /** @type {HTMLElement} */ (document.querySelector('.stage'))
          return node.dataset.q !== before || node.dataset.state === 'won'
        },
        question,
        { timeout: 3000 },
      )
      // The tap fell into the pause after a mistake: the next turn taps again.
      .catch(() => {})
  }
  throw new Error('The lesson did not end after 200 turns')
}

test.describe('with its recordings the game needs no other voice', () => {
  // Which sentences are said does not depend on the browser, and these games are long: one browser is enough.
  test.skip(({ browserName }) => browserName !== 'chromium', 'the same sentences in every browser')

  /** @param {import('@playwright/test').Page} page */
  const played = (page) => page.evaluate(() => /** @type {string[]} */ (/** @type {any} */ (window).__chai.played))

  for (const lang of /** @type {const} */ (['uk', 'en', 'cs'])) {
    test.describe(lang, () => {
      test.beforeEach(async ({ page }) => {
        await stubSpeech(page)
        await useLang(page, lang)
      })

      test('the title of a topic is a recording', async ({ page }) => {
        await page.goto('./?test=1&clips=1#/')
        await page.locator('.topic__title').first().click()
        await expect.poll(async () => (await played(page)).length).toBeGreaterThan(0)
        expect(await spokenTexts(page)).toEqual([])
      })

      for (const id of lessonIds) {
        test(`${id}: every level, mistakes included, is spoken by recordings alone`, async ({ page }) => {
          test.slow()
          const errors = watchErrors(page)
          /** @type {string[]} */
          const leftToTheDevice = []
          /** @type {string[]} */
          const recordings = []

          await page.goto('./?test=1&clips=1#/')
          const { lessons } = await page.evaluate(() => /** @type {any} */ (window).__chai)
          const levels = lessons.find((/** @type {{ id: string }} */ lesson) => lesson.id === id).levels

          for (let level = 0; level < levels; level++) {
            await test.step(`level ${level + 1}`, async () => {
              await page.goto(`./?test=1&clips=1#/lesson/${id}/${level}`)
              // A fresh page, so the previous level is fully gone.
              await page.reload()
              await expect(page.locator('.stage')).toHaveAttribute('data-level', String(level))
              await playWithMistakes(page)
              // The words of the win are still being said.
              await page.waitForTimeout(300)
              leftToTheDevice.push(...(await spokenTexts(page)))
              recordings.push(...(await played(page)))
            })
          }

          expect([...new Set(leftToTheDevice)], 'phrases with a sentence that has no recording').toEqual([])
          expect(recordings.length).toBeGreaterThan(10)
          expect(recordings.filter((clip) => !clip.startsWith(`${lang}/`))).toEqual([])
          expect(errors).toEqual([])
        })
      }
    })
  }
})

test('a real recording is decoded and played by this browser, and the spare voice stays silent', async ({ page }) => {
  await stubSpeech(page)
  await useLang(page, 'uk')
  await page.addInitScript(() => {
    /** Recordings are the only sounds that get decoded: the effects are synthesised. @type {WeakSet<AudioBuffer>} */
    const decoded = new WeakSet()
    const heard = { decoded: 0, started: 0, ended: 0 }
    Object.assign(window, { __heard: heard })
    const decode = BaseAudioContext.prototype.decodeAudioData
    BaseAudioContext.prototype.decodeAudioData = function (...args) {
      const result = decode.apply(this, /** @type {any} */ (args))
      void result.then((buffer) => {
        decoded.add(buffer)
        heard.decoded++
      })
      return result
    }
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.buffer && decoded.has(this.buffer)) {
        heard.started++
        this.addEventListener('ended', () => heard.ended++)
      }
      return start.apply(this, /** @type {any} */ (args))
    }
  })

  // No test flag: the real player, at real speed. The tap on the card is what wakes the sound.
  await page.goto('./#/')
  await page.locator('.card[data-lesson="numbers-lock"]').click()
  await expect(page.locator('.stage')).toHaveAttribute('data-lesson', 'numbers-lock')

  const heard = () => page.evaluate(() => /** @type {any} */ (window).__heard)
  // A recording played to its end: the browser decoded the file and its audio clock runs.
  await expect.poll(async () => (await heard()).ended, { timeout: 15_000 }).toBeGreaterThan(0)
  // Had a recording failed to load or to end, the spare voice would have said the phrase by now.
  await page.waitForTimeout(3000)
  expect(await spokenTexts(page)).toEqual([])
  expect((await heard()).started).toBeGreaterThan(0)
})
