import { expect, test } from '@playwright/test'
import { playToWin, spoken, stubSpeech, useLang, watchErrors } from './helpers.js'

/** Hold the gear the way an adult would. @param {import('@playwright/test').Page} page @param {number} ms */
async function holdGear(page, ms) {
  const box = await page.locator('.gear').boundingBox()
  if (!box) throw new Error('no gear')
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.waitForTimeout(ms)
  await page.mouse.up()
}

test.describe('menu', () => {
  test.beforeEach(async ({ page }) => {
    await stubSpeech(page)
    await useLang(page, 'uk')
  })

  test('a tap on a porthole starts the lesson, home brings the child back', async ({ page }) => {
    const errors = watchErrors(page)
    await page.goto('./?test=1#/')
    await expect(page.locator('.topic__title')).toContainText('Цифри')
    await page.locator('.card[data-lesson="numbers-lock"]').click()
    await expect(page.locator('.stage')).toHaveAttribute('data-lesson', 'numbers-lock')
    await expect(page.locator('.tile')).toHaveCount(10)

    await page.locator('.hud-btn--home').click()
    await expect(page.locator('.menu')).toBeVisible()
    await expect(page.locator('.stage')).toHaveCount(0)
    expect(errors).toEqual([])
  })

  test('nothing in the menu scrolls sideways and every control is big enough', async ({ page }) => {
    await page.goto('./?test=1#/')
    const overflow = await page.locator('.menu').evaluate((menu) => menu.scrollWidth - menu.clientWidth)
    expect(overflow).toBeLessThanOrEqual(0)
    const sizes = await page
      .locator('.lang, .gear, .card, .topic__title')
      .evaluateAll((nodes) => nodes.map((node) => Math.min(node.clientWidth, node.clientHeight)))
    for (const size of sizes) expect(size).toBeGreaterThanOrEqual(56)
  })

  test('stars are shown for the chosen language only', async ({ page }) => {
    await page.goto('./?test=1#/lesson/numbers-lock/0')
    await playToWin(page)
    await page.locator('.big-btn--home').click()

    const card = page.locator('.card[data-lesson="numbers-lock"]')
    await expect(card).toHaveAttribute('data-stars', '3')
    await expect(card.locator('.card__star[data-lit]')).toHaveCount(3)

    await page.locator('.lang[data-lang="cs"]').click()
    await expect(card).toHaveAttribute('data-stars', '0')
    await page.locator('.lang[data-lang="uk"]').click()
    await expect(card).toHaveAttribute('data-stars', '3')
  })

  test('a flag switches the language of the voice and of the screen, and it is remembered', async ({ page }) => {
    await page.goto('./?test=1#/')
    await page.locator('.lang[data-lang="cs"]').click()
    await expect(page.locator('.topic__title')).toContainText('Čísla')
    await expect(page.locator('html')).toHaveAttribute('lang', 'cs')
    expect((await spoken(page)).at(-1)).toEqual({ text: 'Čísla', lang: 'cs-CZ' })

    await page.reload()
    await expect(page.locator('.lang[data-lang="cs"]')).toHaveAttribute('aria-pressed', 'true')

    await page.locator('.card[data-lesson="numbers-lock"]').click()
    await expect(page.locator('.stage')).toHaveAttribute('data-expected', /.+/)
    await expect.poll(async () => (await spoken(page)).at(-1)?.text).toMatch(/Najdi číslo /)
  })

  test('the level goes up after two three-star runs', async ({ page }) => {
    await page.goto('./?test=1#/')
    await page.locator('.card[data-lesson="numbers-lock"]').click()
    await expect(page.locator('.stage')).toHaveAttribute('data-level', '0')
    await playToWin(page)
    await page.locator('.big-btn--again').click()
    await expect(page.locator('.stage')).toHaveAttribute('data-state', 'playing')
    await playToWin(page)
    await expect(page.locator('.win')).toHaveAttribute('data-level-up', '')

    await page.locator('.big-btn--again').click()
    await expect(page.locator('.stage')).toHaveAttribute('data-level', '1')
  })
})

test.describe('a device without a voice for the language', () => {
  test.beforeEach(async ({ page }) => {
    await stubSpeech(page, ['en-US'])
    await useLang(page, 'uk')
  })

  test('the flag is marked and the number to find is shown on screen', async ({ page }) => {
    await page.goto('./?test=1#/')
    await expect(page.locator('.lang[data-lang="uk"] .lang__muted')).toBeVisible()
    await expect(page.locator('.lang[data-lang="cs"] .lang__muted')).toBeVisible()
    await expect(page.locator('.lang[data-lang="en"] .lang__muted')).toHaveCount(0)

    await page.locator('.card[data-lesson="numbers-lock"]').click()
    const stage = page.locator('.stage')
    await expect(stage).toHaveAttribute('data-expected', /.+/)
    const expected = await stage.getAttribute('data-expected')
    await expect(page.locator('.hud-target')).toBeVisible()
    await expect(page.locator('.hud-target')).toHaveText(String(expected))

    // The lesson is fully playable in silence.
    await playToWin(page)
    expect(await spoken(page)).toEqual([])
  })

  test('with a voice, the number is not shown: the child has to listen', async ({ page }) => {
    await page.goto('./?test=1#/')
    await page.locator('.lang[data-lang="en"]').click()
    await page.locator('.card[data-lesson="numbers-lock"]').click()
    await expect(page.locator('.stage')).toHaveAttribute('data-expected', /.+/)
    await expect(page.locator('.hud-target')).toBeHidden()
  })
})

test.describe('parent corner', () => {
  test.beforeEach(async ({ page }) => {
    await stubSpeech(page)
    await useLang(page, 'uk')
    await page.goto('./?test=1#/lesson/numbers-lock/0')
    await playToWin(page)
    await page.locator('.big-btn--home').click()
  })

  test('opens after a two-second hold, not after a tap', async ({ page }) => {
    await page.locator('.gear').click()
    await expect(page.locator('.parents')).toHaveCount(0)
    await expect(page.locator('.gear__hint')).toBeVisible()

    await holdGear(page, 900)
    await expect(page.locator('.parents')).toHaveCount(0)

    await holdGear(page, 2200)
    await expect(page.locator('.parents')).toBeVisible()
    await page.locator('.pbtn[data-action="close"]').click()
    await expect(page.locator('.parents')).toHaveCount(0)
  })

  test('sets the level, mutes the sound and resets progress', async ({ page }) => {
    await holdGear(page, 2200)
    const row = page.locator('.parents__row[data-lesson="numbers-lock"]')
    await expect(row.locator('.pbtn').nth(0)).toHaveAttribute('aria-pressed', 'true')
    await row.locator('.pbtn').nth(1).click()
    await expect(row.locator('.pbtn').nth(1)).toHaveAttribute('aria-pressed', 'true')

    const sound = page.locator('.pbtn[data-action="sound"]')
    await expect(sound).toHaveAttribute('aria-pressed', 'true')
    await sound.click()
    await expect(page.locator('.pbtn[data-action="sound"]')).toHaveAttribute('aria-pressed', 'false')

    const reset = page.locator('.pbtn[data-action="reset"]')
    await reset.click()
    await expect(page.locator('.card[data-lesson="numbers-lock"]')).toHaveAttribute('data-stars', '3')
    await page.locator('.pbtn[data-action="reset"]').click()
    await expect(page.locator('.card[data-lesson="numbers-lock"]')).toHaveAttribute('data-stars', '0')

    await page.locator('.pbtn[data-action="close"]').click()
    // Sound is off: the lesson shows the number instead of saying it.
    const before = (await spoken(page)).length
    await page.locator('.card[data-lesson="numbers-lock"]').click()
    await expect(page.locator('.hud-target')).toBeVisible()
    expect((await spoken(page)).length).toBe(before)
  })
})
