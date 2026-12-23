import { readdirSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { playToWin, spoken, stubSpeech, useLang, watchErrors } from './helpers.js'

// One test per lesson file: a new lesson is tested the moment its file exists.
const lessonIds = readdirSync(new URL('../../src/lessons', import.meta.url))
  .filter((name) => name.endsWith('.js'))
  .map((name) => name.replace(/\.js$/, ''))

test.beforeEach(async ({ page }) => {
  await stubSpeech(page)
  await useLang(page, 'uk')
})

test('the catalogue is consistent and lists every lesson file', async ({ page }) => {
  await page.goto('./?test=1#/')
  const info = await page.evaluate(() => /** @type {any} */ (window).__chai)
  expect(info.problems).toEqual([])
  expect(info.lessons.map((/** @type {{ id: string }} */ lesson) => lesson.id).sort()).toEqual([...lessonIds].sort())
})

for (const id of lessonIds) {
  test(`${id}: every level can be played to a three-star win`, async ({ page }) => {
    const errors = watchErrors(page)
    await page.goto('./?test=1#/')
    const info = await page.evaluate(() => /** @type {any} */ (window).__chai)
    const levels = info.lessons.find((/** @type {{ id: string }} */ lesson) => lesson.id === id).levels
    // The work grows with the levels: WebKit needs up to 13 seconds for a long one.
    test.setTimeout(levels * 20_000)

    for (let level = 0; level < levels; level++) {
      await test.step(`level ${level + 1}`, async () => {
        await page.goto(`./?test=1#/lesson/${id}/${level}`)
        // A fresh page, so the previous level is fully gone.
        await page.reload()
        const stage = page.locator('.stage')
        await expect(stage).toHaveAttribute('data-level', String(level))

        await playToWin(page)

        await expect(stage).toHaveAttribute('data-stars', '3')
        await expect(page.locator('.win__star[data-lit]')).toHaveCount(3)
        await expect(page.locator('.big-btn--again')).toBeVisible()
        await expect(page.locator('.big-btn--home')).toBeVisible()
      })
    }

    // The lesson spoke, and in the chosen language.
    const said = await spoken(page)
    expect(said.length).toBeGreaterThan(3)
    expect(said.every((phrase) => phrase.lang === 'uk-UA')).toBe(true)
    expect(errors).toEqual([])
  })

  test(`${id}: buttons are big enough and none sits at the bottom edge`, async ({ page }) => {
    await page.goto(`./?test=1#/lesson/${id}/0`)
    await expect(page.locator('.stage')).toHaveAttribute('data-expected', /.+/)
    const viewport = page.viewportSize()
    const boxes = await page.locator('.tile, .hud-btn, .countable').evaluateAll((nodes) =>
      nodes.map((node) => {
        const box = node.getBoundingClientRect()
        return { width: box.width, height: box.height, bottom: box.bottom, name: node.className }
      }),
    )
    expect(boxes.length).toBeGreaterThan(2)
    for (const box of boxes) {
      expect(Math.min(box.width, box.height), `${box.name} size`).toBeGreaterThanOrEqual(56)
      expect(box.bottom, `${box.name} bottom`).toBeLessThanOrEqual((viewport?.height ?? 0) - 20)
    }
  })
}
