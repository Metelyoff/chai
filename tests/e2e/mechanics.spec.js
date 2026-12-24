import { expect, test } from '@playwright/test'
import { answerRight, spoken, spokenTexts, stubSpeech, useLang, watchErrors } from './helpers.js'

/** A tile that is not the answer. @param {import('@playwright/test').Page} page */
async function wrongTile(page) {
  const expected = await page.locator('.stage').getAttribute('data-expected')
  return page.locator(`.tile:not([data-value="${expected}"]):not([data-done])`).first()
}

test.describe('counting: touch, say, move aside', () => {
  test.beforeEach(async ({ page }) => {
    await stubSpeech(page)
    await useLang(page, 'uk')
    await page.goto('./?test=1&speed=1#/lesson/numbers-bananas/1')
    await expect(page.locator('.stage')).toHaveAttribute('data-expected', /.+/)
  })

  test('there are as many things as the answer, and each tap counts one aloud', async ({ page }) => {
    const expected = Number(await page.locator('.stage').getAttribute('data-expected'))
    const things = page.locator('.countable')
    await expect(things).toHaveCount(expected)

    await things.nth(0).click()
    await expect(things.nth(0)).toHaveAttribute('data-counted', '')
    await expect.poll(async () => (await spoken(page)).at(-1)?.text).toBe('один')

    // The same thing twice is still one thing.
    await things.nth(0).click({ force: true })
    await expect(page.locator('.countable[data-counted]')).toHaveCount(1)

    if (expected > 1) {
      await things.nth(1).click()
      await expect.poll(async () => (await spoken(page)).at(-1)?.text).toBe('два')
    }
    // Counting is not answering.
    await expect(page.locator('.stage')).toHaveAttribute('data-q', '1')
  })

  test('a mistake brings the pile back; a second one counts it for him and shows the number', async ({ page }) => {
    const errors = watchErrors(page)
    const stage = page.locator('.stage')
    const expected = Number(await stage.getAttribute('data-expected'))
    await page.locator('.countable').first().click()

    await (await wrongTile(page)).click()
    await expect.poll(async () => (await spoken(page)).at(-1)?.text).toMatch(/^Це .+\. Порахуй ще раз\.$/)
    await expect(page.locator('.countable[data-counted]')).toHaveCount(0)

    await page.waitForTimeout(900)
    await (await wrongTile(page)).click()
    await expect.poll(async () => (await spoken(page)).map((phrase) => phrase.text)).toContain('Порахуймо разом.')
    // The right number glows and the game counts every thing itself, one at a time.
    await expect(page.locator(`.tile[data-value="${expected}"]`)).toHaveAttribute('data-hint', '')
    await expect(page.locator('.countable[data-counted]')).toHaveCount(expected, { timeout: 15_000 })

    await answerRight(page)
    await expect(stage).toHaveAttribute('data-q', '2')
    // While counting the names are bare; the answer is confirmed in a sentence.
    expect((await spokenTexts(page)).filter((text) => /^Так, .+!$/.test(text))).toHaveLength(1)
    expect(errors).toEqual([])
  })

  test('he may answer while the game is still counting for him', async ({ page }) => {
    const stage = page.locator('.stage')
    await (await wrongTile(page)).click()
    await page.waitForTimeout(900)
    await (await wrongTile(page)).click()
    await expect.poll(async () => (await spoken(page)).map((phrase) => phrase.text)).toContain('Порахуймо разом.')
    // Only the usual short pause after a mistake, not the whole count.
    await page.waitForTimeout(1000)
    await answerRight(page)
    await expect(stage).toHaveAttribute('data-q', '2')
  })
})

test.describe('gears: a lever on a gate, and a mistake costs one gear', () => {
  test.beforeEach(async ({ page }) => {
    await stubSpeech(page)
    await useLang(page, 'uk')
  })

  /** Level 2 opens with the gears 1 to 6: shift up to the second one. @param {import('@playwright/test').Page} page */
  async function inSecondGear(page) {
    await page.goto('./?test=1&speed=1#/lesson/numbers-sled/1')
    const stage = page.locator('.stage')
    await expect(stage).toHaveAttribute('data-expected', '1')
    await answerRight(page)
    await answerRight(page)
    await expect(stage).toHaveAttribute('data-expected', '3')
    return stage
  }

  test('the lever sits on the gear that is in, and that gear leaves the game', async ({ page }) => {
    await inSecondGear(page)
    await expect(page.locator('.gate__knob')).toHaveText('2')
    await expect(page.locator('.tile[data-value="1"]')).toHaveAttribute('data-done', '')
    await expect(page.locator('.tile[data-value="2"]')).toHaveAttribute('data-done', '')
    await expect(page.locator('.tile[data-value="3"]')).not.toHaveAttribute('data-done', '')
  })

  test('a wrong gear costs one gear, and the gear that was lost comes back to life', async ({ page }) => {
    const errors = watchErrors(page)
    const stage = await inSecondGear(page)

    await page.locator('.tile[data-value="5"]').click()
    await expect.poll(async () => (await spoken(page)).at(-1)?.text).toBe("Це п'ять. Крок назад. Тепер два.")
    await expect(stage).toHaveAttribute('data-expected', '2')
    await expect(page.locator('.tile[data-value="2"]')).not.toHaveAttribute('data-done', '')
    await expect(page.locator('.gate__knob')).toHaveText('1')

    await answerRight(page)
    await expect(stage).toHaveAttribute('data-expected', '3')
    await expect(page.locator('.gate__knob')).toHaveText('2')
    expect(errors).toEqual([])
  })

  test('the gear that was missed does not cost a second one: it glows instead', async ({ page }) => {
    const stage = await inSecondGear(page)
    await page.locator('.tile[data-value="5"]').click()
    await expect(stage).toHaveAttribute('data-expected', '2')
    await answerRight(page)
    await expect(stage).toHaveAttribute('data-expected', '3')

    await page.locator('.tile[data-value="5"]').click()
    await expect.poll(async () => (await spoken(page)).at(-1)?.text).toBe("Це п'ять. А шукаємо три.")
    await expect(page.locator('.tile[data-value="3"]')).toHaveAttribute('data-hint', '')
    // Still in second gear, still the third one that is due.
    await page.waitForTimeout(1200)
    await expect(stage).toHaveAttribute('data-expected', '3')
    await expect(page.locator('.gate__knob')).toHaveText('2')
  })

  test('the first gear has nothing to lose', async ({ page }) => {
    await page.goto('./?test=1&speed=1#/lesson/numbers-sled/1')
    const stage = page.locator('.stage')
    await expect(stage).toHaveAttribute('data-expected', '1')

    await page.locator('.tile[data-value="4"]').click()
    await expect.poll(async () => (await spoken(page)).at(-1)?.text).toBe('Це чотири. А шукаємо один.')
    await page.waitForTimeout(1200)
    await expect(stage).toHaveAttribute('data-expected', '1')
    await expect(stage).toHaveAttribute('data-q', '1')
  })

  test('a gear made again is not written down twice', async ({ page }) => {
    const stage = await inSecondGear(page)
    await page.locator('.tile[data-value="5"]').click()
    await expect(stage).toHaveAttribute('data-expected', '2')
    await answerRight(page)
    await expect(stage).toHaveAttribute('data-expected', '3')
    await answerRight(page)

    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('chai:v1') ?? '{}'))
    const items = saved.langs.uk.items.numbers
    // The third gear was missed once; the second was made twice but asked for once.
    expect(items['3']).toEqual({ seen: 1, ok: 0, mix: { 5: 1 } })
    expect(items['2'].seen).toBe(1)
    expect(items['2'].ok).toBe(1)
  })

  test('gears tapped in order faster than the sled moves all count, and none is a mistake', async ({ page }) => {
    await page.goto('./?test=1&speed=1#/lesson/numbers-sled/1')
    const stage = page.locator('.stage')
    await expect(stage).toHaveAttribute('data-expected', '1')

    // A child who knows the row: one tap every third of a second, about three times faster than the story.
    for (const gear of [1, 2, 3, 4, 5, 6]) {
      await page.locator(`.tile[data-value="${gear}"]`).click({ force: true })
      await page.waitForTimeout(330)
    }

    // The race is won, and the next one begins.
    await expect(stage).toHaveAttribute('data-group', '1', { timeout: 20_000 })
    expect((await spokenTexts(page)).filter((text) => text.includes('Крок назад'))).toEqual([])
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('chai:v1') ?? '{}'))
    const items = saved.langs.uk.items.numbers
    for (const gear of [1, 2, 3, 4, 5, 6]) expect(items[gear], `gear ${gear}`).toEqual({ seen: 1, ok: 1 })
  })

  test('a tap ahead that does not continue the row is dropped, not counted', async ({ page }) => {
    await page.goto('./?test=1&speed=1#/lesson/numbers-sled/1')
    const stage = page.locator('.stage')
    await expect(stage).toHaveAttribute('data-expected', '1')

    await page.locator('.tile[data-value="1"]').click({ force: true })
    // While the sled is still moving: the wrong gear, then the right one.
    await page.waitForTimeout(150)
    await page.locator('.tile[data-value="5"]').click({ force: true })
    // It is not shown as taken, only to be given back without a word.
    expect(await page.locator('.tile[data-value="5"]').getAttribute('data-ahead')).toBeNull()
    await page.waitForTimeout(150)
    await page.locator('.tile[data-value="2"]').click({ force: true })
    expect(await page.locator('.tile[data-value="2"]').getAttribute('data-ahead')).toBeNull()

    // Neither was taken: the second gear is still due, and nothing was written down as a mix-up.
    await page.waitForTimeout(2500)
    await expect(stage).toHaveAttribute('data-expected', '2')
    await expect(page.locator('.gate__knob')).toHaveText('1')
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('chai:v1') ?? '{}'))
    expect(Object.keys(saved.langs.uk.items.numbers)).toEqual(['1'])
  })

  test('shifting down runs from the top gear to the bottom one', async ({ page }) => {
    await page.goto('./?test=1#/lesson/numbers-sled/3')
    const stage = page.locator('.stage')
    await expect(stage).toHaveAttribute('data-expected', /.+/)
    /** @type {string[]} */
    const asked = []
    for (let i = 0; i < 15; i++) {
      asked.push((await stage.getAttribute('data-expected')) ?? '')
      await answerRight(page)
    }
    expect(asked.join(' ')).toBe('5 4 3 2 1 8 7 6 5 4 10 9 8 7 6')
    await expect(stage).toHaveAttribute('data-state', 'won')
  })

  for (const size of [
    { width: 320, height: 568 },
    { width: 568, height: 320 },
    { width: 640, height: 360 },
  ]) {
    test(`ten gears stay big enough on a ${size.width}×${size.height} screen`, async ({ page }) => {
      await page.setViewportSize(size)
      await page.goto('./?test=1#/lesson/numbers-sled/1')
      await expect(page.locator('.stage')).toHaveAttribute('data-expected', /.+/)
      // The second stage of level 2 has all ten gears.
      for (let i = 0; i < 6; i++) await answerRight(page)
      await expect(page.locator('.tile')).toHaveCount(10)

      const boxes = await page.locator('.tile, .hud-btn').evaluateAll((nodes) =>
        nodes.map((node) => {
          const box = node.getBoundingClientRect()
          return { width: box.width, height: box.height, bottom: box.bottom, name: node.className }
        }),
      )
      for (const box of boxes) {
        expect(Math.min(box.width, box.height), `${box.name} size`).toBeGreaterThanOrEqual(56)
        expect(box.bottom, `${box.name} bottom`).toBeLessThanOrEqual(size.height - 20)
      }
    })
  }

  test('without a voice the row to shift through stands in one line, inside the narrowest scene', async ({ page }) => {
    await stubSpeech(page, ['en-US'])
    await page.setViewportSize({ width: 568, height: 320 })
    await page.goto('./?test=1#/lesson/numbers-sled/1')
    await expect(page.locator('.stage')).toHaveAttribute('data-expected', /.+/)
    for (let i = 0; i < 6; i++) await answerRight(page)

    const label = page.locator('.hud-target')
    await expect(label).toHaveText('1 → 10')
    const pill = await label.boundingBox()
    const scene = await page.locator('.stage__scene').boundingBox()
    if (!pill || !scene) throw new Error('nothing to measure')
    const text = await label.evaluate((node) => {
      const range = document.createRange()
      range.selectNodeContents(node)
      const box = range.getBoundingClientRect()
      return { left: box.left, right: box.right, height: box.height }
    })
    expect(text.height, 'one line of text').toBeLessThan(50)
    expect(text.left).toBeGreaterThanOrEqual(pill.x)
    expect(text.right).toBeLessThanOrEqual(pill.x + pill.width)
    expect(pill.x).toBeGreaterThanOrEqual(scene.x)
    expect(pill.x + pill.width).toBeLessThanOrEqual(scene.x + scene.width)
  })

  for (const size of [
    { width: 640, height: 360 },
    { width: 844, height: 390 },
    { width: 1024, height: 768 },
  ]) {
    test(`held sideways (${size.width}×${size.height}) the race keeps most of the width with ten gears`, async ({
      page,
    }) => {
      await page.setViewportSize(size)
      await page.goto('./?test=1#/lesson/numbers-sled/1')
      await expect(page.locator('.stage')).toHaveAttribute('data-expected', /.+/)
      for (let i = 0; i < 6; i++) await answerRight(page)
      await expect(page.locator('.tile')).toHaveCount(10)

      const scene = await page.locator('.stage__scene').boundingBox()
      expect(scene?.width ?? 0, 'the scene').toBeGreaterThanOrEqual(size.width * 0.58)

      // The gate stands as a column: the slots read 1 2, 3 4 from the top, as on an upright screen.
      /** @param {number} gear */
      const slot = async (gear) => {
        const box = await page.locator(`.tile[data-value="${gear}"]`).boundingBox()
        if (!box) throw new Error(`no slot ${gear}`)
        return box
      }
      const [one, two, three, ten] = [await slot(1), await slot(2), await slot(3), await slot(10)]
      expect(Math.abs(one.y - two.y)).toBeLessThan(1)
      expect(two.x).toBeGreaterThan(one.x + one.width)
      expect(three.y).toBeGreaterThan(one.y + one.height)
      expect(Math.abs(three.x - one.x)).toBeLessThan(1)
      for (const box of [one, ten]) {
        expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(56)
        expect(box.y + box.height).toBeLessThanOrEqual(size.height - 20)
      }
    })
  }
})

test.describe('order', () => {
  test.beforeEach(async ({ page }) => {
    await stubSpeech(page)
    await useLang(page, 'uk')
  })

  test('a number tapped in its turn leaves the game; out of turn it gets a hint', async ({ page }) => {
    await page.goto('./?test=1&speed=1#/lesson/numbers-rocket/0')
    const stage = page.locator('.stage')
    await expect(stage).toHaveAttribute('data-expected', '1')
    await expect.poll(async () => (await spoken(page)).map((phrase) => phrase.text).join(' ')).toContain(
      'Рахуй по порядку. Перше число — один.',
    )

    await page.locator('.tile[data-value="3"]').click()
    await expect.poll(async () => (await spoken(page)).at(-1)?.text).toBe('Це три. А шукаємо один.')
    await expect(stage).toHaveAttribute('data-expected', '1')

    await page.waitForTimeout(900)
    await answerRight(page)
    await expect(page.locator('.tile[data-value="1"]')).toHaveAttribute('data-done', '')
    await expect(stage).toHaveAttribute('data-expected', '2')
  })

  test('the countdown runs from the biggest number to the smallest', async ({ page }) => {
    await page.goto('./?test=1#/lesson/numbers-rocket/0')
    const stage = page.locator('.stage')
    await expect(stage).toHaveAttribute('data-expected', /.+/)
    /** @type {string[]} */
    const asked = []
    for (let i = 0; i < 15; i++) {
      asked.push((await stage.getAttribute('data-expected')) ?? '')
      await answerRight(page)
    }
    expect(asked.join(' ')).toBe('1 2 3 4 5 6 7 8 9 10 5 4 3 2 1')
    // Counting is a rhythm: "one, two, three", without a "yes" in front of every number.
    const said = await spokenTexts(page)
    expect(said).toEqual(expect.arrayContaining(['один', 'два', 'три']))
    expect(said.filter((text) => text.startsWith('Так,'))).toEqual([])
    await expect(stage).toHaveAttribute('data-state', 'won')
  })

  test('the missing number is the one hidden in the row, and finding it fills the gap', async ({ page }) => {
    await page.goto('./?test=1#/lesson/numbers-rocket/1')
    const stage = page.locator('.stage')
    await expect(stage).toHaveAttribute('data-expected', /.+/)
    for (let i = 0; i < 20; i++) await answerRight(page)

    const expected = await stage.getAttribute('data-expected')
    const shown = await page.locator('.strip__cell:not([data-gap])').allTextContents()
    expect(shown).toHaveLength(9)
    expect(shown).not.toContain(expected)
    await expect(page.locator('.strip__cell[data-gap]')).toHaveText('?')
    await expect(page.locator('.tile')).toHaveCount(3)

    const gap = page.locator('.strip__cell[data-gap]')
    await page.locator(`.tile[data-value="${expected}"]`).click()
    await expect(gap).toHaveText(String(expected))
    await expect.poll(async () => (await spokenTexts(page)).filter((text) => /^Так, .+!$/.test(text))).toHaveLength(1)
  })
})
