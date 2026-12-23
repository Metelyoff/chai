import { expect, test } from '@playwright/test'
import { answerRight, spoken, stubSpeech, useLang, watchErrors } from './helpers.js'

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
    await expect.poll(async () => (await spoken(page)).at(-1)?.text).toBe('Це три. Шукай один.')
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
  })
})
