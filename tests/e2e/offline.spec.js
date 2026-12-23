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
  // The page belongs to the worker from the first visit on, with no reload: a recording asked for
  // in the middle of that first game comes from the cache, not from the network.
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true)

  await context.setOffline(true)
  // The recordings are in the cache too, and come out of it with no network.
  const recording = await page.evaluate(async () => {
    for (const name of await caches.keys()) {
      const cached = await (await caches.open(name)).keys()
      const clip = cached.find((request) => new URL(request.url).pathname.endsWith('.mp3'))
      if (clip) return fetch(clip.url).then((response) => (response.ok ? 'served' : `status ${response.status}`))
    }
    return 'no recording in the cache'
  })
  expect(recording).toBe('served')
  await page.goto('./?test=1#/lesson/numbers-lock/0')
  await expect(page.locator('.stage')).toHaveAttribute('data-lesson', 'numbers-lock')
  // The font and the pictures came from the cache too.
  await expect.poll(() => page.evaluate(() => document.fonts.check('900 40px "Nunito Variable"'))).toBe(true)
  await playToWin(page)
  await expect(page.locator('.stage')).toHaveAttribute('data-stars', '3')
})
