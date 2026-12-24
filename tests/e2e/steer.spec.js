import { expect, test } from '@playwright/test'
import { answerRight, playToWin, spokenTexts, stubSpeech, useLang, watchErrors } from './helpers.js'

const THEMES = ['pirate', 'space', 'jungle', 'winter', 'night', 'voyage']

/**
 * Open the wheel in a theme and wait for its first question.
 * @param {import('@playwright/test').Page} page
 * @param {{ theme?: string, speed?: number, level?: Record<string, unknown> }} [options]
 */
async function open(page, { theme = 'pirate', speed = 1, level = {} } = {}) {
  // The showcase borrows the levels of the published lesson, whose first level helps: ask for none here.
  const settings = encodeURIComponent(JSON.stringify({ guide: 0, ...level }))
  await page.goto(`./?test=1&speed=${speed}&level=${settings}#/dev/steer/${theme}/directions/0`)
  const stage = page.locator('.stage')
  await expect(stage).toHaveAttribute('data-expected', /left|right/)
  return stage
}

/** @param {import('@playwright/test').Page} page */
async function ways(page) {
  const right = (await page.locator('.stage').getAttribute('data-expected')) ?? ''
  return { right, wrong: right === 'left' ? 'right' : 'left', sign: right === 'left' ? -1 : 1 }
}

/** The middle of an element. @param {import('@playwright/test').Page} page @param {string} selector */
async function middle(page, selector) {
  const box = await page.locator(selector).boundingBox()
  if (!box) throw new Error(`no ${selector}`)
  return { x: box.x + box.width / 2, y: box.y + box.height / 2, width: box.width }
}

/**
 * Pull the wheel sideways and let it go.
 * @param {import('@playwright/test').Page} page
 * @param {number} way in widths of the wheel, negative to the left
 * @param {string} [from] what the hand takes hold of
 */
async function pull(page, way, from = '.wheel__box') {
  const { width } = await middle(page, '.wheel__box')
  const start = await middle(page, from)
  await page.mouse.move(start.x, start.y)
  await page.mouse.down()
  await page.mouse.move(start.x + way * width, start.y, { steps: 12 })
  await page.mouse.up()
}

/** How far the wheel is turned, in degrees. @param {import('@playwright/test').Page} page */
const angle = (page) =>
  page.locator('.wheel__dial').evaluate((node) => {
    const { a, b } = new DOMMatrix(getComputedStyle(node).transform)
    return (Math.atan2(b, a) * 180) / Math.PI
  })

/** What the statistics hold. @param {import('@playwright/test').Page} page */
const items = (page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('chai:v1') ?? '{}').langs?.uk?.items?.directions ?? {})

test.beforeEach(async ({ page }) => {
  await stubSpeech(page)
  await useLang(page, 'uk')
})

test.describe('the wheel', () => {
  test('a tap on the right side answers, and the wheel turns that way by itself', async ({ page }) => {
    const errors = watchErrors(page)
    const stage = await open(page)
    const { right, sign } = await ways(page)
    await page.locator(`.tile[data-value="${right}"]`).click()
    await expect.poll(async () => (await angle(page)) * sign).toBeGreaterThan(15)
    await expect(stage).toHaveAttribute('data-q', '2', { timeout: 10_000 })
    expect((await items(page))[right]).toEqual({ seen: 1, ok: 1 })
    expect(errors).toEqual([])
  })

  test('turned far enough it answers, and springs back to the middle', async ({ page }) => {
    const errors = watchErrors(page)
    const stage = await open(page)
    const { right, sign } = await ways(page)
    await pull(page, sign * 0.7)
    await expect(stage).toHaveAttribute('data-q', '2', { timeout: 10_000 })
    expect((await items(page))[right]).toEqual({ seen: 1, ok: 1 })
    await expect.poll(async () => Math.abs(await angle(page))).toBeLessThan(1)
    expect(errors).toEqual([])
  })

  test('one pull is one answer: begun on the wrong button and drawn the right way, it is only right', async ({ page }) => {
    const stage = await open(page)
    const { right, wrong, sign } = await ways(page)
    // From the far button across the wheel, out to the other side and back again.
    const { width } = await middle(page, '.wheel__box')
    const start = await middle(page, `.tile[data-value="${wrong}"]`)
    await page.mouse.move(start.x, start.y)
    await page.mouse.down()
    await expect(page.locator(`.tile[data-value="${wrong}"]`)).toHaveAttribute('data-pressed', '')
    await page.mouse.move(start.x + sign * width * 0.8, start.y, { steps: 12 })
    await expect(page.locator(`.tile[data-value="${wrong}"]`)).not.toHaveAttribute('data-pressed', '')
    await page.mouse.move(start.x, start.y, { steps: 12 })
    await page.mouse.up()

    await expect(stage).toHaveAttribute('data-q', '2', { timeout: 10_000 })
    await page.waitForTimeout(500)
    await expect(stage).toHaveAttribute('data-q', '2')
    expect(await items(page)).toEqual({ [right]: { seen: 1, ok: 1 } })
  })

  test('after a wrong pull the same hand may turn it back and over to the right side', async ({ page }) => {
    const stage = await open(page)
    const { right, wrong, sign } = await ways(page)
    const start = await middle(page, '.wheel__box')
    await page.mouse.move(start.x, start.y)
    await page.mouse.down()
    await page.mouse.move(start.x - sign * start.width * 0.8, start.y, { steps: 12 })
    // Still held on the wrong side when answers are taken again: that is not a second mistake.
    await page.waitForTimeout(1500)
    expect(await items(page)).toEqual({ [right]: { seen: 1, ok: 0, mix: { [wrong]: 1 } } })
    await expect(page.locator('.tile[data-hint]')).toHaveCount(0)
    await expect(stage).toHaveAttribute('data-q', '1')

    await page.mouse.move(start.x + sign * start.width * 0.8, start.y, { steps: 24 })
    await expect(stage).toHaveAttribute('data-q', '2', { timeout: 10_000 })
    await page.mouse.up()
  })

  test('turned over to the right side in the pause after a mistake and held there, it answers when the pause ends', async ({ page }) => {
    const stage = await open(page)
    const { sign } = await ways(page)
    const start = await middle(page, '.wheel__box')
    await page.mouse.move(start.x, start.y)
    await page.mouse.down()
    await page.mouse.move(start.x - sign * start.width * 0.8, start.y, { steps: 6 })
    await expect(page.locator('[data-wrong]')).toHaveCount(1)
    await page.mouse.move(start.x + sign * start.width * 0.8, start.y, { steps: 6 })
    await expect(stage).toHaveAttribute('data-q', '2', { timeout: 10_000 })
    await page.mouse.up()
  })

  for (const slide of [14, 22]) {
    test(`a tap that slides ${slide} px is still a tap`, async ({ page }) => {
      const stage = await open(page)
      const { right, sign } = await ways(page)
      const start = await middle(page, `.tile[data-value="${right}"]`)
      await page.mouse.move(start.x, start.y)
      await page.mouse.down()
      await page.mouse.move(start.x - sign * slide, start.y + 2, { steps: 5 })
      await page.mouse.up()
      await expect(stage).toHaveAttribute('data-q', '2', { timeout: 10_000 })
      expect(await items(page)).toEqual({ [right]: { seen: 1, ok: 1 } })
    })
  }

  test('a button swept outwards, towards the edge of the screen, is pressed: there is no room for a pull', async ({ page }) => {
    const stage = await open(page)
    const { right, sign } = await ways(page)
    const start = await middle(page, `.tile[data-value="${right}"]`)
    await page.mouse.move(start.x, start.y)
    await page.mouse.down()
    await page.mouse.move(start.x + sign * 32, start.y, { steps: 5 })
    await page.mouse.up()
    await expect(stage).toHaveAttribute('data-q', '2', { timeout: 10_000 })
    expect(await items(page)).toEqual({ [right]: { seen: 1, ok: 1 } })
  })

  test('a short pull springs back and answers nothing, wherever it began', async ({ page }) => {
    const stage = await open(page)
    const { sign } = await ways(page)
    await pull(page, sign * 0.25)
    await pull(page, -sign * 0.25)
    // From a button towards the wheel, and given up: not a tap on that button.
    await pull(page, 0.3, '.tile[data-value="left"]')
    await pull(page, -0.3, '.tile[data-value="right"]')
    await expect.poll(async () => Math.abs(await angle(page))).toBeLessThan(1)
    await expect(stage).toHaveAttribute('data-q', '1')
    await expect(page.locator('[data-wrong]')).toHaveCount(0)
    expect(await items(page)).toEqual({})
  })

  test('a right pull made in the pause after a mistake counts when the pause ends, once', async ({ page }) => {
    const stage = await open(page)
    const { right, wrong, sign } = await ways(page)
    await page.locator(`.tile[data-value="${wrong}"]`).click()
    // Let the tapped wheel come through the middle first.
    await page.waitForTimeout(350)
    const start = await middle(page, '.wheel__box')
    await page.mouse.move(start.x, start.y)
    await page.mouse.down()
    await page.mouse.move(start.x + sign * start.width * 0.9, start.y, { steps: 4 })
    expect((await angle(page)) * sign).toBeGreaterThan(20)
    // Not one more move: the hand only holds it.
    await expect(stage).toHaveAttribute('data-q', '2', { timeout: 10_000 })

    // Held on into the next question it is spent, whichever way that one asks for.
    await page.waitForTimeout(3500)
    await expect(stage).toHaveAttribute('data-q', '2')
    await expect(page.locator('[data-wrong]')).toHaveCount(0)
    expect(await items(page)).toEqual({ [right]: { seen: 1, ok: 0, mix: { [wrong]: 1 } } })
    await page.mouse.up()
  })

  test('let go before the pause after a mistake ends, it answers nothing', async ({ page }) => {
    const stage = await open(page)
    const { wrong, sign } = await ways(page)
    await page.locator(`.tile[data-value="${wrong}"]`).click()
    await page.waitForTimeout(250)
    await pull(page, sign * 0.7)
    await page.waitForTimeout(2000)
    await expect(stage).toHaveAttribute('data-q', '1')
  })

  test('a pull made between two questions waits till the next one is said, and then counts', async ({ page }) => {
    const stage = await open(page)
    const first = await ways(page)
    await page.locator(`.tile[data-value="${first.right}"]`).click()
    await page.waitForTimeout(700)
    await expect(stage).toHaveAttribute('data-q', '1')
    const start = await middle(page, '.wheel__box')
    await page.mouse.move(start.x, start.y)
    await page.mouse.down()
    await page.mouse.move(start.x + start.width * 0.9, start.y, { steps: 4 })

    await expect(stage).toHaveAttribute('data-q', '2', { timeout: 10_000 })
    const second = await ways(page)
    if (second.right === 'right') {
      await expect(stage).toHaveAttribute('data-q', '3', { timeout: 10_000 })
    } else {
      await expect(page.locator('[data-wrong][data-value="right"]')).toHaveCount(1)
    }
    await page.mouse.up()
  })

  test('for people who asked for less motion it goes back without swinging past the middle', async ({ page }) => {
    /** The furthest it swings to the other side after it is let go, in degrees. */
    const swing = async () => {
      await open(page)
      await pull(page, 0.35)
      let furthest = 0
      for (let i = 0; i < 40; i++) {
        furthest = Math.min(furthest, await angle(page))
        await page.waitForTimeout(16)
      }
      return furthest
    }
    expect(await swing()).toBeLessThan(-1)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('about:blank')
    expect(await swing()).toBeGreaterThan(-0.1)
  })

  test('a palm lying on the screen does not lock it', async ({ page }) => {
    const stage = await open(page)
    const { sign } = await ways(page)
    // A second finger that came first and never moves.
    await page.locator('.stage__board').evaluate((board) => {
      board.dispatchEvent(
        new PointerEvent('pointerdown', { pointerId: 77, pointerType: 'touch', clientX: 20, clientY: 400, bubbles: true }),
      )
    })
    await pull(page, sign * 0.7)
    await expect(stage).toHaveAttribute('data-q', '2', { timeout: 10_000 })
  })
})

test.describe('steering', () => {
  test('the voice names the way, then says it again; a mistake is named, and the second one gives help', async ({ page }) => {
    await open(page)
    const { right, wrong, sign } = await ways(page)
    const word = { left: 'ліворуч', right: 'праворуч' }
    const name = /** @type {Record<string, string>} */ (word)
    await expect.poll(async () => (await spokenTexts(page)).join(' ')).toContain(`Кермо ${name[right]}!`)

    await page.locator(`.tile[data-value="${wrong}"]`).click()
    await expect.poll(async () => (await spokenTexts(page)).at(-1)).toBe(`Це було ${name[wrong]}. Кермо ${name[right]}!`)
    await expect(page.locator('.tile[data-hint]')).toHaveCount(0)
    await page.waitForTimeout(1200)

    await page.locator(`.tile[data-value="${wrong}"]`).click()
    await expect(page.locator(`.tile[data-value="${right}"]`)).toHaveAttribute('data-hint', '')
    await expect(page.locator('.wheel')).toHaveAttribute('data-stiff', wrong)
    await page.waitForTimeout(2000)

    // The wrong way is stiff now: the pull that answered before does not. The right way is as easy as ever.
    await pull(page, -sign * 0.7)
    await page.waitForTimeout(1500)
    await expect(page.locator('.stage')).toHaveAttribute('data-q', '1')
    await expect(page.locator('[data-wrong]')).toHaveCount(0)
    await pull(page, sign * 0.7)
    await expect(page.locator('.stage')).toHaveAttribute('data-q', '2', { timeout: 10_000 })
    await expect(page.locator('.wheel')).not.toHaveAttribute('data-stiff', /.*/)
    expect((await spokenTexts(page)).filter((text) => text.startsWith('Так,'))).toEqual([])
  })

  test('guided turns glow from the start and stay out of the statistics', async ({ page }) => {
    const stage = await open(page, { speed: 20, level: { guide: 2 } })
    for (const q of ['1', '2']) {
      await expect(stage).toHaveAttribute('data-q', q)
      const { right } = await ways(page)
      await expect(page.locator(`.tile[data-value="${right}"]`)).toHaveAttribute('data-hint', '')
      await answerRight(page)
    }
    await expect(stage).toHaveAttribute('data-q', '3')
    await expect(page.locator('.tile[data-hint]')).toHaveCount(0)
    expect(await items(page)).toEqual({})
  })

  test('away from danger: the voice names the other side, and nothing goes into the statistics', async ({ page }) => {
    const stage = await open(page, { level: { away: true } })
    const { right, wrong } = await ways(page)
    const name = /** @type {Record<string, string>} */ ({ left: 'ліворуч', right: 'праворуч' })
    await expect.poll(async () => (await spokenTexts(page)).join(' ')).toContain(`Небезпека ${name[wrong]}!`)
    await page.locator(`.tile[data-value="${wrong}"]`).click()
    await expect.poll(async () => (await spokenTexts(page)).at(-1)).toBe(`Кермо ${name[right]}!`)
    await page.waitForTimeout(1200)
    await answerRight(page)
    await expect(stage).toHaveAttribute('data-q', '2')
    expect(await items(page)).toEqual({})
  })

  test('without a voice an arrow shows the way', async ({ page }) => {
    await stubSpeech(page, ['en-US'])
    await open(page)
    const { right } = await ways(page)
    await expect(page.locator('.hud-target')).toHaveText(right === 'left' ? '←' : '→')
  })

  test('away from danger the picture shows where the danger is, not where to steer', async ({ page }) => {
    await stubSpeech(page, ['en-US'])
    await open(page, { level: { away: true } })
    const { wrong } = await ways(page)
    await expect(page.locator('.hud-target')).toHaveText(wrong === 'left' ? /⚠.* ←/ : /⚠.* →/)
  })

  for (const theme of THEMES) {
    test(`plays to the end in the theme ${theme}`, async ({ page }) => {
      const errors = watchErrors(page)
      const stage = await open(page, { theme, speed: 20 })
      await playToWin(page)
      await expect(stage).toHaveAttribute('data-stars', '3')
      await expect(stage).toHaveAttribute('data-q', '12')
      expect(errors).toEqual([])
    })
  }

  for (const theme of ['pirate', 'night', 'voyage']) {
    for (const size of [
      { width: 320, height: 568 },
      { width: 568, height: 320 },
      { width: 412, height: 839 },
      { width: 863, height: 360 },
      { width: 1080, height: 810 },
    ]) {
      test(`${theme} on ${size.width}×${size.height}: buttons are big enough, apart, and off the bottom edge`, async ({ page }) => {
        await page.setViewportSize(size)
        await open(page, { theme })
        const boxes = await page.locator('.wheel > .tile, .wheel__box, .hud-btn').evaluateAll((nodes) =>
          nodes.map((node) => {
            const { left, right, top, bottom, width, height } = node.getBoundingClientRect()
            return { left, right, top, bottom, width, height, name: node.className }
          }),
        )
        expect(boxes).toHaveLength(5)
        for (const box of boxes) {
          expect(Math.min(box.width, box.height), `${box.name} size`).toBeGreaterThanOrEqual(64)
          expect(box.bottom, `${box.name} bottom`).toBeLessThanOrEqual(size.height - 20)
          expect(box.left, `${box.name} left`).toBeGreaterThanOrEqual(0)
          expect(box.right, `${box.name} right`).toBeLessThanOrEqual(size.width)
          for (const other of boxes) {
            if (other === box) continue
            const apart =
              box.right <= other.left || other.right <= box.left || box.bottom <= other.top || other.bottom <= box.top
            expect(apart, `${box.name} and ${other.name}`).toBe(true)
          }
        }
      })
    }
  }
})
