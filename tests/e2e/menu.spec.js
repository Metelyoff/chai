import { expect, test } from '@playwright/test'
import { playToWin, setVoices, spoken, stubSpeech, useLang, watchErrors } from './helpers.js'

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
    await expect(page.locator('.topic[data-topic="numbers"] .topic__title')).toContainText('Цифри')
    await page.locator('.card[data-lesson="numbers-lock"]').click()
    await expect(page.locator('.stage')).toHaveAttribute('data-lesson', 'numbers-lock')
    await expect(page.locator('.tile')).toHaveCount(10)

    await page.locator('.hud-btn--home').click()
    await expect(page.locator('.menu')).toBeVisible()
    await expect(page.locator('.stage')).toHaveCount(0)
    expect(errors).toEqual([])
  })

  test('home goes back to the menu, so the device back button never lands in a lesson', async ({ page }) => {
    await page.goto('./?test=1#/')
    const atMenu = await page.evaluate(() => history.length)
    for (const id of ['numbers-lock', 'numbers-rocket']) {
      await page.locator(`.card[data-lesson="${id}"]`).click()
      await expect(page.locator('.stage')).toHaveAttribute('data-lesson', id)
      await page.locator('.hud-btn--home').click()
      await expect(page.locator('.menu')).toBeVisible()
    }
    // The lessons are ahead of the menu in history, not behind it, and they do not pile up.
    expect(await page.evaluate(() => history.length)).toBe(atMenu + 1)
  })

  test('home pressed twice in a row still ends in the menu, not outside the app', async ({ page }) => {
    await page.goto('./?test=1#/')
    await page.locator('.card[data-lesson="numbers-lock"]').click()
    await expect(page.locator('.stage')).toBeVisible()
    // Two activations before the screen has had time to change.
    await page.locator('.hud-btn--home').evaluate((home) => {
      home.click()
      home.click()
    })
    await expect(page.locator('.menu')).toBeVisible()
    await page.waitForTimeout(300)
    await expect(page.locator('.menu')).toBeVisible()
    expect(page.url()).toMatch(/#\/$/)
  })

  test('home from a lesson opened by its address puts the menu in its place', async ({ page }) => {
    await page.goto('./?test=1#/lesson/numbers-lock/0')
    await expect(page.locator('.stage')).toBeVisible()
    const atLesson = await page.evaluate(() => history.length)
    await page.locator('.hud-btn--home').click()
    await expect(page.locator('.menu')).toBeVisible()
    expect(await page.evaluate(() => history.length)).toBe(atLesson)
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

  test('on the narrowest phone the gear keeps its size and the portholes stay two across', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 })
    await page.goto('./?test=1#/')
    const menu = page.locator('.menu')
    expect(await menu.evaluate((node) => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(0)
    const gear = await page.locator('.gear').boundingBox()
    expect(Math.min(gear?.width ?? 0, gear?.height ?? 0)).toBeGreaterThanOrEqual(64)
    for (const flag of await page.locator('.lang').all()) {
      const box = await flag.boundingBox()
      expect(Math.min(box?.width ?? 0, box?.height ?? 0)).toBeGreaterThanOrEqual(56)
    }
    const tops = await page.locator('.card').evaluateAll((cards) => cards.map((card) => card.getBoundingClientRect().top))
    expect(tops[0]).toBe(tops[1])
    expect(tops[2]).toBeGreaterThan(tops[1])
  })

  test('a level set in another tab is the one that opens', async ({ page, context }) => {
    await page.goto('./?test=1#/')
    const card = page.locator('.card[data-lesson="numbers-lock"]')
    await expect(card).toHaveAttribute('data-level', '0')

    const other = await context.newPage()
    await stubSpeech(other)
    await other.goto('./?test=1#/')
    await holdGear(other, 2200)
    await other.locator('.plesson[data-lesson="numbers-lock"] .pseg').nth(1).click()
    await other.close()

    await expect(card).toHaveAttribute('data-level', '1')
    await card.click()
    await expect(page.locator('.stage')).toHaveAttribute('data-level', '1')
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
    await expect(page.locator('.topic[data-topic="numbers"] .topic__title')).toContainText('Čísla')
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
    await expect(page.locator('.menu')).toBeVisible()
  })

  test('opens after a two-second hold, not after a tap', async ({ page }) => {
    await page.locator('.gear').click()
    await expect(page.locator('.parents')).toHaveCount(0)
    await expect(page.locator('.gear__hint')).toBeVisible()

    await holdGear(page, 900)
    await expect(page.locator('.parents')).toHaveCount(0)

    await holdGear(page, 2200)
    await expect(page.locator('.parents')).toBeVisible()
    await page.locator('.parents [data-action="close"]').click()
    await expect(page.locator('.parents')).toHaveCount(0)
  })

  test('closes with Escape and with a tap beside the sheet, and gives the focus back to the gear', async ({ page }) => {
    await holdGear(page, 2200)
    await expect(page.locator('.parents')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.locator('.parents')).toHaveCount(0)
    await expect(page.locator('.gear')).toBeFocused()

    await holdGear(page, 2200)
    await expect(page.locator('.parents')).toBeVisible()
    // A tap inside the sheet is not a tap beside it.
    await page.locator('.parents h2').click()
    await expect(page.locator('.parents')).toBeVisible()
    await page.mouse.click(4, 4)
    await expect(page.locator('.parents')).toHaveCount(0)
  })

  test('the hold is not lost when the device finishes loading its voices meanwhile', async ({ page }) => {
    const box = await page.locator('.gear').boundingBox()
    if (!box) throw new Error('no gear')
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await page.waitForTimeout(700)
    await setVoices(page, ['en-US'])
    await page.waitForTimeout(1500)
    await page.mouse.up()

    await expect(page.locator('.parents')).toBeVisible()
    // And the flags did learn the news.
    await expect(page.locator('.lang[data-lang="uk"] .lang__muted')).toHaveCount(1)
    await expect(page.locator('.lang[data-lang="en"] .lang__muted')).toHaveCount(0)
    await expect(page.locator('.ptab[data-view="uk"] .ptab__muted')).toHaveCount(1)
    await expect(page.locator('.parents__voice')).toContainText('немає голосу')
  })

  test('a finger that drifts while holding still opens it', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'pixel7', 'a real touch needs the Chromium protocol')
    const box = await page.locator('.gear').boundingBox()
    if (!box) throw new Error('no gear')
    const x = Math.round(box.x + box.width / 2)
    const y = Math.round(box.y + box.height / 2)
    const client = await page.context().newCDPSession(page)
    /** @param {'touchStart' | 'touchMove' | 'touchEnd'} type @param {{ x: number, y: number }[]} touchPoints */
    const touch = (type, touchPoints) => client.send('Input.dispatchTouchEvent', { type, touchPoints })

    await touch('touchStart', [{ x, y }])
    await page.waitForTimeout(400)
    // Down the screen: the direction the menu scrolls in.
    for (const dy of [6, 12, 18, 24]) await touch('touchMove', [{ x, y: y + dy }])
    await page.waitForTimeout(1900)
    await touch('touchEnd', [])
    await expect(page.locator('.parents')).toBeVisible()
  })

  test('sets the level: the sheet says what it is, the porthole shows it and opens it', async ({ page }) => {
    await holdGear(page, 2200)
    const row = page.locator('.plesson[data-lesson="numbers-lock"]')
    await expect(row.locator('.pseg').nth(0)).toHaveAttribute('aria-pressed', 'true')
    await expect(row.locator('.plesson__note')).toContainText('Рівень 1: Клавіші на звичних місцях')
    await expect(row.locator('.plesson__stars')).toHaveAttribute('data-stars', '3')

    await row.locator('.pseg').nth(1).click()
    await expect(row.locator('.pseg').nth(1)).toHaveAttribute('aria-pressed', 'true')
    await expect(row.locator('.pseg').nth(0)).toHaveAttribute('aria-pressed', 'false')
    await expect(row.locator('.plesson__note')).toContainText('Рівень 2: Ті самі цифри, але перемішані')

    const card = page.locator('.card[data-lesson="numbers-lock"]')
    await expect(card).toHaveAttribute('data-level', '1')
    await expect(card.locator('.card__pip')).toHaveCount(2)
    await expect(card.locator('.card__pip[data-on]')).toHaveCount(2)
    await expect(card).toHaveAttribute('aria-label', /Рівень 2/)

    await page.locator('.parents [data-action="close"]').click()
    await card.click()
    await expect(page.locator('.stage')).toHaveAttribute('data-level', '1')
  })

  test('lists the lessons in the order of the menu', async ({ page }) => {
    const inMenu = await page.locator('.card').evaluateAll((cards) => cards.map((card) => card.getAttribute('data-lesson')))
    await holdGear(page, 2200)
    await expect(page.locator('.parents')).toBeVisible()
    const inCorner = await page
      .locator('.plesson')
      .evaluateAll((rows) => rows.map((row) => row.getAttribute('data-lesson')))
    expect(inCorner).toEqual(inMenu)
  })

  test('a tap on a level does not move the sheet', async ({ page }) => {
    // A phone on its side: the sheet is far taller than the screen.
    await page.setViewportSize({ width: 844, height: 390 })
    await holdGear(page, 2200)
    const sheet = page.locator('.parents__sheet')
    const last = page.locator('.plesson').last()
    await last.scrollIntoViewIfNeeded()
    const before = await sheet.evaluate((node) => node.scrollTop)
    expect(before).toBeGreaterThan(0)

    await last.locator('.pseg').nth(1).click()
    await expect(last.locator('.pseg').nth(1)).toHaveAttribute('aria-pressed', 'true')
    expect(await sheet.evaluate((node) => node.scrollTop)).toBe(before)
    // Every button of the sheet is big enough for a thumb.
    const sizes = await sheet
      .locator('button')
      .evaluateAll((nodes) => nodes.map((node) => Math.min(node.clientWidth, node.clientHeight)))
    for (const size of sizes) expect(size).toBeGreaterThanOrEqual(48)
  })

  test('shows and sets the progress of another language without changing the language of the game', async ({ page }) => {
    await holdGear(page, 2200)
    const row = page.locator('.plesson[data-lesson="numbers-lock"]')
    await expect(page.locator('.ptab[data-view="uk"]')).toHaveAttribute('aria-pressed', 'true')
    await expect(row.locator('.plesson__stars')).toHaveAttribute('data-stars', '3')

    await page.locator('.ptab[data-view="cs"]').click()
    await expect(page.locator('.ptab[data-view="cs"]')).toHaveAttribute('aria-pressed', 'true')
    await expect(row.locator('.plesson__stars')).toHaveAttribute('data-stars', '0')
    await row.locator('.pseg').nth(1).click()

    // The game and the text of the corner are still Ukrainian, and so is the porthole's level.
    await expect(page.locator('html')).toHaveAttribute('lang', 'uk')
    await expect(page.locator('.parents h2')).toHaveText('Для батьків')
    const card = page.locator('.card[data-lesson="numbers-lock"]')
    await expect(card).toHaveAttribute('data-level', '0')

    await page.locator('.parents [data-action="close"]').click()
    await page.locator('.lang[data-lang="cs"]').click()
    await expect(card).toHaveAttribute('data-level', '1')
    await expect(card).toHaveAttribute('data-stars', '0')
  })

  test('shows which numbers get mixed up, for the language looked at', async ({ page }) => {
    await page.evaluate(() => {
      const data = JSON.parse(localStorage.getItem('chai:v1') ?? '{}')
      data.langs.uk.items = { numbers: { 6: { seen: 4, ok: 1, mix: { 9: 2, 8: 1 } } } }
      localStorage.setItem('chai:v1', JSON.stringify(data))
    })
    await page.reload()
    await holdGear(page, 2200)
    await expect(page.locator('.pmix')).toHaveText(['6 · 9×2', '6 · 8×1'])

    await page.locator('.ptab[data-view="en"]').click()
    await expect(page.locator('.pmix')).toHaveCount(0)
    await expect(page.locator('.parents')).toContainText('Поки немає помилок.')
  })

  test('mutes the sound, and resets progress only after a second answer', async ({ page }) => {
    await holdGear(page, 2200)
    const sound = page.locator('.parents [data-action="sound"]')
    await expect(sound).toHaveAttribute('role', 'switch')
    await expect(sound).toHaveAttribute('aria-checked', 'true')
    await sound.click()
    await expect(sound).toHaveAttribute('aria-checked', 'false')

    const card = page.locator('.card[data-lesson="numbers-lock"]')
    await page.locator('.parents [data-action="reset"]').click()
    await expect(page.locator('.parents')).toContainText('Стерти зірки, рівні, статистику й колекцію для всіх мов?')
    await expect(card).toHaveAttribute('data-stars', '3')
    await page.locator('.parents [data-action="reset-cancel"]').click()
    await expect(card).toHaveAttribute('data-stars', '3')

    await page.locator('.parents [data-action="reset"]').click()
    await page.locator('.parents [data-action="reset-confirm"]').click()
    await expect(card).toHaveAttribute('data-stars', '0')
    await expect(page.locator('.parents__status')).toHaveText('Прогрес стерто')
    await expect(page.locator('.plesson[data-lesson="numbers-lock"] .plesson__stars')).toHaveAttribute('data-stars', '0')

    await page.locator('.parents [data-action="close"]').click()
    // Sound is off: the lesson shows the number instead of saying it.
    const before = (await spoken(page)).length
    await card.click()
    await expect(page.locator('.hud-target')).toBeVisible()
    expect((await spoken(page)).length).toBe(before)
  })
})
