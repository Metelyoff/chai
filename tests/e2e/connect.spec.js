import { expect, test } from '@playwright/test'
import { answerRight, spoken, spokenTexts, stubSpeech, useLang, watchErrors } from './helpers.js'

/**
 * The showcase with one figure pinned: the tests must not depend on which figures there are or which
 * were found before. `night` lays the board over its scene, `space` gives it a part of the screen.
 * @param {{ theme?: string, extra?: string, level?: Record<string, unknown> }} [how] `extra` goes into
 *   the query, e.g. `&speed=1`; `level` adds level settings
 */
function address({ theme = 'night', extra = '', level = {} } = {}) {
  const settings = encodeURIComponent(JSON.stringify({ figures: ['fish'], pick: 1, ...level }))
  return `./?test=1${extra}&level=${settings}#/dev/connect/${theme}/numbers/0`
}

/**
 * The stars that can be tapped now, once they stand still: the value, the size as it is laid out and
 * the middle on screen. The camera flies between frames, and a turned screen lays everything out again.
 * @param {import('@playwright/test').Page} page
 * @returns {Promise<{ value: string, size: number, x: number, y: number }[]>}
 */
function starsInPlay(page) {
  return page.evaluate(async () => {
    const read = () =>
      [...document.querySelectorAll('.sky__spot:not([data-later]) > .tile:not([data-done])')].map((node) => {
        const tile = /** @type {HTMLElement} */ (node)
        const box = tile.getBoundingClientRect()
        return {
          value: tile.dataset.value ?? '',
          // A star that pops is bigger for a moment; the size it is laid out with is what counts.
          size: Math.min(tile.offsetWidth, tile.offsetHeight),
          x: box.left + box.width / 2,
          y: box.top + box.height / 2,
        }
      })
    const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))
    let before = ''
    for (let i = 0; i < 200; i++) {
      await frame()
      await frame()
      const now = JSON.stringify(read())
      if (now === before) return read()
      before = now
    }
    throw new Error('The stars never stood still')
  })
}

/** How many stars the figure on the board has. @param {import('@playwright/test').Page} page */
const starCount = (page) => page.locator('.sky__spot').count()

test.beforeEach(async ({ page }) => {
  await stubSpeech(page)
  await useLang(page, 'uk')
})

test.describe('constellations: join the stars in order', () => {
  test('a figure is joined star by star, turns into its picture, is named and is kept', async ({ page }) => {
    const errors = watchErrors(page)
    // Without the album the finished figure stays on the board, where it can be looked at.
    await page.goto(address({ level: { album: false } }))
    const stage = page.locator('.stage')
    await expect(stage).toHaveAttribute('data-expected', '1')
    await expect.poll(async () => (await spokenTexts(page)).join(' ')).toContain("З'єднуй по порядку. Тепер один.")
    await expect(page.locator('.sky__art')).toBeHidden()
    await expect(page.locator('.album')).toHaveCount(0)

    const count = await starCount(page)
    expect(count).toBeGreaterThanOrEqual(4)
    for (let star = 1; star <= count; star++) {
      await expect(stage).toHaveAttribute('data-expected', String(star))
      await answerRight(page)
      await expect(page.locator(`.tile[data-value="${star}"]`)).toHaveAttribute('data-done', '')
      // A ray runs to every star from the one before it.
      expect(await page.locator('.sky__line').count()).toBeGreaterThanOrEqual(star - 1)
    }

    await expect(stage).toHaveAttribute('data-state', 'won')
    // The finished figure is still there under the win: every star lit, the picture under the rays.
    await expect(page.locator('.sky__spot > .tile[data-done]')).toHaveCount(count)
    await expect(page.locator('.sky__art')).toBeVisible()
    await expect(page.locator('.sky__art')).toHaveCSS('opacity', '1')
    // The fish is a closed figure: its last ray runs back to the first star.
    await expect(page.locator('.sky__line')).toHaveCount(count)

    // Counting is a rhythm: the bare names, then what the figure is.
    const said = await spokenTexts(page)
    expect(said).toEqual(expect.arrayContaining(['один', 'два', 'три', 'Риба!']))
    expect(said.filter((text) => text.startsWith('Так,'))).toEqual([])
    expect(said.indexOf('Риба!')).toBeGreaterThan(said.lastIndexOf('три'))

    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('chai:v1') ?? '{}'))
    expect(saved.collections.figures).toEqual({ fish: 1 })
    expect(errors).toEqual([])
  })

  test('the picture comes out of the dark while the stars are joined', async ({ page }) => {
    await page.goto(address({ level: { album: false, glimpse: 0.5 } }))
    const stage = page.locator('.stage')
    const art = page.locator('.sky__art')
    const count = await starCount(page)
    const opacity = async () => Number(await art.evaluate((node) => getComputedStyle(node).opacity))

    // The first third of the stars is a riddle.
    for (let star = 1; star <= Math.floor(count / 3); star++) {
      await expect(stage).toHaveAttribute('data-expected', String(star))
      await answerRight(page)
    }
    await expect(art).toBeHidden()
    // Then it shows through, more with every star, and whole only at the end.
    for (let star = Math.floor(count / 3) + 1; star < count; star++) {
      await expect(stage).toHaveAttribute('data-expected', String(star))
      await answerRight(page)
    }
    await expect(art).toBeVisible()
    await expect.poll(opacity).toBeGreaterThan(0.2)
    expect(await opacity()).toBeLessThan(0.55)
    await answerRight(page)
    await expect(stage).toHaveAttribute('data-state', 'won')
    await expect(art).toHaveCSS('opacity', '1')
  })

  test('the album shows what was found before and takes the new figure in', async ({ page }) => {
    const errors = watchErrors(page)
    // An owl was found on another day.
    await page.addInitScript(() => {
      const saved = JSON.parse(localStorage.getItem('chai:v1') ?? 'null')
      if (!saved || saved.collections) return
      localStorage.setItem('chai:v1', JSON.stringify({ ...saved, collections: { figures: { owl: 1 } } }))
    })
    await page.goto(address({ extra: '&speed=1' }))
    const album = page.locator('.album')
    const found = album.locator('.album__cell[data-found]')
    // While the scene comes in, the album is there: the owl as a picture, the fish as stars to join.
    await expect(album).toHaveAttribute('data-shown', '')
    await expect(found).toHaveCount(1)
    await expect(album.locator('.album__cell[data-figure="owl"] .album__rays')).toHaveCount(1)
    await expect(album.locator('.album__cell[data-figure="fish"] .album__rays')).toHaveCount(0)
    expect(await album.locator('.album__cell').count()).toBeGreaterThanOrEqual(2)
    // Nothing of it can be tapped, and it is no button to measure.
    expect(await album.locator('button, [role="button"]').count()).toBe(0)

    // It makes way for the stars.
    const stage = page.locator('.stage')
    await expect(stage).toHaveAttribute('data-expected', '1')
    await expect(album).not.toHaveAttribute('data-shown', '')
    // Out of the picture altogether while the stars are played: a leaning scene must not carry it.
    await expect(album).toBeHidden()
    await page.goto(address())
    await expect(stage).toHaveAttribute('data-expected', '1')
    const count = await starCount(page)
    for (let star = 1; star <= count; star++) await answerRight(page)

    // At the end the fish lands in it, beside the owl, and the album makes way for the win.
    await expect(stage).toHaveAttribute('data-state', 'won')
    await expect(found).toHaveCount(2)
    await expect(album.locator('.album__cell[data-figure="fish"][data-new] .album__rays')).toHaveCount(1)
    await expect(album.locator('.album__cell[data-figure="owl"][data-new]')).toHaveCount(0)
    await expect(album).toBeHidden()
    await expect(page.locator('.sky')).toHaveCount(0)
    expect(errors).toEqual([])
  })

  test('a star tapped ahead out of its turn is not shown as taken, and is not counted', async ({ page }) => {
    await page.goto(address({ extra: '&speed=1', level: { album: false } }))
    const stage = page.locator('.stage')
    await expect(stage).toHaveAttribute('data-expected', '1')
    const star = (/** @type {number} */ value) => page.locator(`.sky__spot > .tile[data-value="${value}"]`)
    await expect(star(3)).toBeVisible()

    await star(1).click({ force: true })
    // While the first star is still lighting up: the third, which is not next.
    await page.waitForTimeout(150)
    await star(3).click({ force: true })
    // It does not sink in as a star that was taken would, only to come back without a word.
    expect(await star(3).getAttribute('data-ahead')).toBeNull()
    // Nor does the second star after it: one wrong tap ends the tapping ahead, so mashing wins nothing.
    await page.waitForTimeout(100)
    await star(2).click({ force: true })
    expect(await star(2).getAttribute('data-ahead')).toBeNull()

    await page.waitForTimeout(2500)
    await expect(stage).toHaveAttribute('data-expected', '2')
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('chai:v1') ?? '{}'))
    expect(Object.keys(saved.langs.uk.items.numbers)).toEqual(['1'])
  })

  test('the next star tapped ahead is shown as taken and answers when its turn comes', async ({ page }) => {
    await page.goto(address({ extra: '&speed=1', level: { album: false } }))
    const stage = page.locator('.stage')
    await expect(stage).toHaveAttribute('data-expected', '1')
    const star = (/** @type {number} */ value) => page.locator(`.sky__spot > .tile[data-value="${value}"]`)
    await expect(star(3)).toBeVisible()

    await star(1).click({ force: true })
    await page.waitForTimeout(150)
    await star(2).click({ force: true })
    expect(await star(2).getAttribute('data-ahead')).not.toBeNull()
    await page.waitForTimeout(100)
    await star(3).click({ force: true })
    expect(await star(3).getAttribute('data-ahead')).not.toBeNull()

    // All three count, none as a mistake, and the fourth is due.
    await expect(stage).toHaveAttribute('data-expected', '4', { timeout: 15_000 })
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('chai:v1') ?? '{}'))
    const items = saved.langs.uk.items.numbers
    for (const value of [1, 2, 3]) expect(items[value], `star ${value}`).toEqual({ seen: 1, ok: 1 })
  })

  test('a star tapped out of turn gets the hint and stays in play', async ({ page }) => {
    await page.goto(address({ extra: '&speed=1' }))
    const stage = page.locator('.stage')
    await expect(stage).toHaveAttribute('data-expected', '1')

    const others = page.locator('.sky__spot:not([data-later]) > .tile:not([data-done]):not([data-value="1"])')
    const first = others.nth(0)
    const second = others.nth(1)
    const tapped = await first.getAttribute('data-value')
    await first.click()
    await expect.poll(async () => (await spoken(page)).at(-1)?.text).toMatch(/^Це .+\. А шукаємо один\.$/)
    await expect(stage).toHaveAttribute('data-expected', '1')
    await expect(stage).toHaveAttribute('data-q', '1')

    // The second mistake makes the right star glow; it still has to be tapped.
    await page.waitForTimeout(900)
    await second.click()
    await expect(page.locator('.tile[data-value="1"]')).toHaveAttribute('data-hint', '')
    await page.waitForTimeout(900)
    await answerRight(page)
    await expect(stage).toHaveAttribute('data-expected', '2')

    // The star that was tapped too early is still an answer, in its turn.
    await expect(page.locator(`.tile[data-value="${tapped}"]`)).not.toHaveAttribute('data-done', '')
    await expect(page.locator(`.tile[data-value="${tapped}"]`)).toBeVisible()
  })

  test('stars tapped in order faster than the rays grow all count, and none is a mistake', async ({ page }) => {
    await page.goto(address({ extra: '&speed=1' }))
    const stage = page.locator('.stage')
    await expect(stage).toHaveAttribute('data-expected', '1')

    // A child who knows the row: one tap every third of a second, faster than the voice names them.
    for (const star of [1, 2, 3]) {
      await page.locator(`.tile[data-value="${star}"]`).click({ force: true })
      await page.waitForTimeout(330)
    }

    await expect(stage).toHaveAttribute('data-expected', '4', { timeout: 20_000 })
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('chai:v1') ?? '{}'))
    for (const star of [1, 2, 3]) expect(saved.langs.uk.items.numbers[star], `star ${star}`).toEqual({ seen: 1, ok: 1 })
  })

  for (const theme of ['night', 'space']) {
    for (const size of [
      { width: 320, height: 568 },
      { width: 568, height: 320 },
    ]) {
      test(`on a ${size.width}×${size.height} screen (${theme}) every star in play is big enough, apart and in reach`, async ({
        page,
      }) => {
        await page.setViewportSize(size)
        await page.goto(address({ theme }))
        const stage = page.locator('.stage')
        await expect(stage).toHaveAttribute('data-expected', /.+/)

        const count = await starCount(page)
        for (let question = 1; question <= count; question++) {
          const expected = await stage.getAttribute('data-expected')
          const stars = await starsInPlay(page)
          const where = `question ${question}`
          expect(stars.map((star) => star.value), `${where}: the star that is due is on show`).toContain(expected)
          for (const star of stars) {
            const name = `${where}, star ${star.value}`
            expect(star.size, `${name} size`).toBeGreaterThanOrEqual(56)
            expect(star.x - star.size / 2, `${name} left`).toBeGreaterThanOrEqual(0)
            expect(star.x + star.size / 2, `${name} right`).toBeLessThanOrEqual(size.width)
            expect(star.y - star.size / 2, `${name} top`).toBeGreaterThanOrEqual(0)
            // Nothing to tap near the bottom edge: the system's own gestures live there.
            expect(star.y + star.size / 2, `${name} bottom`).toBeLessThanOrEqual(size.height - 20)
          }
          for (const [index, a] of stars.entries()) {
            for (const b of stars.slice(index + 1)) {
              const apart = Math.hypot(a.x - b.x, a.y - b.y)
              expect(apart, `${where}: stars ${a.value} and ${b.value} apart`).toBeGreaterThanOrEqual(56)
            }
          }
          // The stars the camera has not come to are out of sight, so they cannot be tapped.
          for (const later of await page.locator('.sky__spot[data-later] > .tile').all()) await expect(later).toBeHidden()
          await answerRight(page)
        }
        await expect(stage).toHaveAttribute('data-state', 'won')
      })
    }
  }

  test('turning the screen in the middle of a figure keeps the star that is due on screen and in reach', async ({
    page,
  }) => {
    const errors = watchErrors(page)
    const upright = { width: 320, height: 568 }
    const sideways = { width: 568, height: 320 }
    await page.setViewportSize(upright)
    // Without the album the finished figure stays, and has to follow the screen as well.
    await page.goto(address({ level: { album: false } }))
    const stage = page.locator('.stage')
    await expect(stage).toHaveAttribute('data-expected', '1')

    const count = await starCount(page)
    for (let question = 1; question <= count; question++) {
      // Turned before every star: the frames are cut again for the board of that moment.
      const size = question % 2 ? sideways : upright
      await page.setViewportSize(size)
      await expect.poll(() => page.evaluate(() => innerWidth)).toBe(size.width)

      const expected = await stage.getAttribute('data-expected')
      expect(expected).toBe(String(question))
      const due = (await starsInPlay(page)).find((star) => star.value === expected)
      expect(due, `star ${expected} is on show`).toBeDefined()
      if (!due) return
      expect(due.x - due.size / 2).toBeGreaterThanOrEqual(0)
      expect(due.x + due.size / 2).toBeLessThanOrEqual(size.width)
      expect(due.y - due.size / 2).toBeGreaterThanOrEqual(0)
      expect(due.y + due.size / 2).toBeLessThanOrEqual(size.height - 20)
      // A real tap: Playwright refuses to click a star that something else covers.
      await answerRight(page)
    }

    await expect(stage).toHaveAttribute('data-state', 'won')
    // The finished figure follows the screen too: the picture fills the smaller side of its board.
    await page.setViewportSize(upright)
    await expect
      .poll(async () => {
        const board = await page.locator('.stage__board').boundingBox()
        const art = await page.locator('.sky__art').boundingBox()
        if (!art || !board || board.width > upright.width) return false
        const inside =
          art.x >= board.x - 1 &&
          art.y >= board.y - 1 &&
          art.x + art.width <= board.x + board.width + 1 &&
          art.y + art.height <= board.y + board.height + 1
        return inside && art.width > board.width * 0.6
      })
      .toBe(true)
    expect(errors).toEqual([])
  })
})
