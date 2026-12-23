import { expect, test } from '@playwright/test'
import { playToWin, stubSpeech, useLang } from './helpers.js'

// The point of the PWA: once opened, the game works with no network at all.
test('after one visit the app loads and plays offline', async ({ page, context }) => {
  await stubSpeech(page)
  await useLang(page, 'uk')

  // A normal visit (no test flag), so the service worker registers as it does on a real device.
  await page.goto('./')
  await expect(page.locator('.card[data-lesson="numbers-lock"]')).toBeVisible()
  await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready
    if (registration.active?.state !== 'activated') {
      await new Promise((resolve) => registration.active?.addEventListener('statechange', resolve, { once: true }))
    }
  })
  // The worker finishes filling its cache right after it activates.
  await expect
    .poll(async () => page.evaluate(async () => (await caches.keys()).length), { timeout: 15_000 })
    .toBeGreaterThan(0)
  await page.waitForTimeout(1500)

  await context.setOffline(true)
  await page.goto('./?test=1#/lesson/numbers-lock/0')
  await expect(page.locator('.stage')).toHaveAttribute('data-lesson', 'numbers-lock')
  // The font and the pictures came from the cache too.
  await expect.poll(() => page.evaluate(() => document.fonts.check('900 40px "Nunito Variable"'))).toBe(true)
  await playToWin(page)
  await expect(page.locator('.stage')).toHaveAttribute('data-stars', '3')
})
