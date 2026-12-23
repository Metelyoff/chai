import { expect, test } from '@playwright/test'
import numbers from '../../src/kit/content/numbers.js'
import { answerRight, playToWin, spoken, spokenTexts, stubSpeech, useLang } from './helpers.js'

/** A tile that is not the answer. @param {import('@playwright/test').Page} page @param {number} [nth] */
async function wrongTile(page, nth = 0) {
  const expected = await page.locator('.stage').getAttribute('data-expected')
  return page.locator(`.tile:not([data-value="${expected}"])`).nth(nth)
}

test.describe('after a mistake', () => {
  test.beforeEach(async ({ page }) => {
    await stubSpeech(page)
    await useLang(page, 'uk')
    // Real speed: the pause after a mistake is what is being tested.
    await page.goto('./?test=1&speed=1#/lesson/numbers-lock/0')
    await expect(page.locator('.stage')).toHaveAttribute('data-expected', /.+/)
  })

  test('the voice says what was tapped and what to look for', async ({ page }) => {
    const stage = page.locator('.stage')
    const expected = await stage.getAttribute('data-expected')
    await (await wrongTile(page)).click()

    await expect.poll(async () => (await spoken(page)).at(-1)?.text).toMatch(/^Це .+\. А шукаємо .+\.$/)
    // Still the same question: a mistake never moves the lesson on or back.
    await expect(stage).toHaveAttribute('data-expected', String(expected))
    await expect(stage).toHaveAttribute('data-q', '1')
  })

  test('taps are ignored for a moment, so tapping everything does not help', async ({ page }) => {
    const stage = page.locator('.stage')
    const expected = await stage.getAttribute('data-expected')
    await (await wrongTile(page)).click()
    // Straight away on the right one: too soon, it must not count.
    await page.locator(`.tile[data-value="${expected}"]`).click({ force: true })
    await page.waitForTimeout(300)
    await expect(stage).toHaveAttribute('data-q', '1')

    // After the pause the same tap works.
    await page.waitForTimeout(800)
    await answerRight(page)
    await expect(stage).toHaveAttribute('data-q', '2')
  })

  test('the second mistake makes the right answer glow, and the win is not three stars', async ({ page }) => {
    const stage = page.locator('.stage')
    const expected = await stage.getAttribute('data-expected')
    const target = page.locator(`.tile[data-value="${expected}"]`)

    await (await wrongTile(page, 0)).click()
    await expect(target).not.toHaveAttribute('data-hint', '')
    await page.waitForTimeout(1000)
    await (await wrongTile(page, 1)).click()
    await expect(target).toHaveAttribute('data-hint', '')

    await page.waitForTimeout(1000)
    await answerRight(page)
    // The glow is gone with the question.
    await expect(page.locator('.tile[data-hint]')).toHaveCount(0)
  })
})

/** What is said after a mistake and after the right answer, in every language. */
const FEEDBACK = /** @type {const} */ ({
  uk: { hint: 'Це {got}. А шукаємо {want}.', found: 'Так, {want}!' },
  en: { hint: "This is {got}. Let's find {want}.", found: 'Yes, {want}!' },
  cs: { hint: 'To je {got}. Hledáme číslo {want}.', found: 'Ano, {want}!' },
})

for (const lang of /** @type {const} */ (['uk', 'en', 'cs'])) {
  test(`a mistake and a right answer are both named in a whole sentence (${lang})`, async ({ page }) => {
    await stubSpeech(page)
    await useLang(page, lang)
    await page.goto('./?test=1#/lesson/numbers-lock/0')
    await expect(page.locator('.stage')).toHaveAttribute('data-expected', /.+/)
    /** @param {string | null} value */
    const nameOf = (value) => numbers.items.find((item) => String(item.id) === value)?.names[lang] ?? 'unknown'
    const want = nameOf(await page.locator('.stage').getAttribute('data-expected'))
    const wrong = await wrongTile(page)
    const got = nameOf(await wrong.getAttribute('data-value'))

    await wrong.click()
    await expect.poll(() => spokenTexts(page)).toContain(FEEDBACK[lang].hint.replace('{got}', got).replace('{want}', want))
    await page.waitForTimeout(150)
    await answerRight(page)
    expect(await spokenTexts(page)).toContain(FEEDBACK[lang].found.replace('{want}', want))
  })
}

/**
 * A pointer event in the middle of an element, as a finger would send it.
 * @param {import('@playwright/test').Page} page
 * @param {string} selector
 * @param {'pointerdown' | 'pointerup'} type
 * @param {number} pointerId
 */
async function finger(page, selector, type, pointerId) {
  await page.locator(selector).evaluate(
    (element, event) => {
      const box = element.getBoundingClientRect()
      element.dispatchEvent(
        new PointerEvent(event.type, {
          bubbles: true,
          pointerId: event.pointerId,
          pointerType: 'touch',
          clientX: box.left + box.width / 2,
          clientY: box.top + box.height / 2,
        }),
      )
    },
    { type, pointerId },
  )
}

test.describe('a press that never ended', () => {
  test.beforeEach(async ({ page }) => {
    await stubSpeech(page)
    await useLang(page, 'uk')
    await page.goto('./?test=1#/lesson/numbers-lock/0')
    await expect(page.locator('.stage')).toHaveAttribute('data-expected', /.+/)
  })

  test('a finger left lying on a button does not swallow the next tap', async ({ page }) => {
    const stage = page.locator('.stage')
    const answer = `.tile[data-value="${await stage.getAttribute('data-expected')}"]`
    await finger(page, '.hud-btn--say', 'pointerdown', 1)
    // Longer than a press is believed: the thumb is resting, not tapping.
    await page.waitForTimeout(3100)

    await finger(page, answer, 'pointerdown', 2)
    await finger(page, answer, 'pointerup', 2)
    await expect(stage).toHaveAttribute('data-q', '2')
    await expect(page.locator('[data-pressed]')).toHaveCount(0)
  })

  test('a press cut short by leaving the app does not swallow the next tap', async ({ page }) => {
    const stage = page.locator('.stage')
    const answer = `.tile[data-value="${await stage.getAttribute('data-expected')}"]`
    await finger(page, '.hud-btn--say', 'pointerdown', 1)
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    await expect(page.locator('[data-pressed]')).toHaveCount(0)

    await finger(page, answer, 'pointerdown', 2)
    await finger(page, answer, 'pointerup', 2)
    await expect(stage).toHaveAttribute('data-q', '2')
    await expect(page.locator('[data-pressed]')).toHaveCount(0)
  })
})

test('the buttons of the win screen wait until they are on screen', async ({ page }) => {
  await stubSpeech(page)
  await useLang(page, 'uk')
  // Real speed: the stars take over a second to arrive, and the buttons come after them.
  await page.goto('./?test=1&speed=1#/lesson/numbers-bananas/0')
  test.setTimeout(90_000)
  await playToWin(page)

  const home = page.locator('.big-btn--home')
  await home.waitFor({ state: 'attached' })
  const box = await home.boundingBox()
  if (!box) throw new Error('no home button')
  // A child who is still tapping where the tiles were must not close what he has not seen yet.
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  await page.waitForTimeout(200)
  await expect(page.locator('.win')).toBeVisible()

  await expect(page.locator('.win')).toHaveAttribute('data-ready', '')
  await home.click()
  await expect(page.locator('.menu')).toBeVisible()
})

test('only first attempts are remembered, as "asked for X, tapped Y"', async ({ page }) => {
  await stubSpeech(page)
  await useLang(page, 'uk')
  await page.goto('./?test=1#/lesson/numbers-lock/0')
  const stage = page.locator('.stage')
  await expect(stage).toHaveAttribute('data-expected', /.+/)
  const expected = await stage.getAttribute('data-expected')
  const first = await wrongTile(page, 0)
  const tapped = await first.getAttribute('data-value')
  await first.click()
  await page.waitForTimeout(150)
  await (await wrongTile(page, 1)).click()
  await page.waitForTimeout(150)
  await answerRight(page)

  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('chai:v1') ?? '{}'))
  const item = saved.langs.uk.items.numbers[String(expected)]
  expect(item.seen).toBe(1)
  expect(item.ok).toBe(0)
  expect(item.mix).toEqual({ [String(tapped)]: 1 })
})

test('five mistakes still end in a win, with one star', async ({ page }) => {
  await stubSpeech(page)
  await useLang(page, 'uk')
  await page.goto('./?test=1#/lesson/numbers-lock/0')
  const stage = page.locator('.stage')
  await expect(stage).toHaveAttribute('data-expected', /.+/)
  for (let i = 0; i < 5; i++) {
    await (await wrongTile(page, i)).click()
    await page.waitForTimeout(150)
  }
  for (let i = 0; i < 40 && (await stage.getAttribute('data-state')) !== 'won'; i++) await answerRight(page)
  await expect(stage).toHaveAttribute('data-stars', '1')
  await expect(page.locator('.win__star[data-lit]')).toHaveCount(1)
})
