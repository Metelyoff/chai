import { expect, test } from '@playwright/test'
import { stubSpeech, useLang, watchErrors } from './helpers.js'

/** Hold the gear the way an adult would. @param {import('@playwright/test').Page} page */
async function openParentCorner(page) {
  const box = await page.locator('.gear').boundingBox()
  if (!box) throw new Error('no gear')
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.waitForTimeout(2200)
  await page.mouse.up()
  await expect(page.locator('.parents')).toBeVisible()
}

/** What the app has saved about the tilt. @param {import('@playwright/test').Page} page */
function savedTilt(page) {
  return page.evaluate(() => JSON.parse(localStorage.getItem('chai:v1') ?? '{}').settings?.tilt)
}

test.describe('the picture leans with the device', () => {
  test.beforeEach(async ({ page }) => {
    await stubSpeech(page)
    await useLang(page, 'uk')
  })

  test('?tilt= holds the picture at a lean, and what asks for the lean carries it', async ({ page }) => {
    const errors = watchErrors(page)
    await page.goto('./?test=1&tilt=1,0#/lesson/numbers-lock/0')
    const stage = page.locator('.stage')
    await expect(stage).toHaveAttribute('data-expected', /.+/)
    // The face of a tile asks for it (`leans`), though it was made after the lean was set.
    const lean = await stage.locator('.tile__face').first().evaluate((node) => [
      node.style.getPropertyValue('--lean-x'),
      node.style.getPropertyValue('--lean-y'),
    ])
    expect(lean).toEqual(['1.000', '0.000'])
    // The screen itself does not: a property there would cost the style of everything in it.
    expect(await stage.evaluate((node) => node.style.getPropertyValue('--lean-x'))).toBe('')
    expect(errors).toEqual([])
  })

  test('a layer with depth goes the way the picture leans, one with a negative depth the other way', async ({ page }) => {
    // Leaning to the right and half as much towards the person.
    await page.goto('./?test=1&tilt=1,-0.5#/lesson/numbers-lock/0')
    const stage = page.locator('.stage')
    await expect(stage).toHaveAttribute('data-expected', /.+/)
    // Layers of the test's own, so that no theme has to have any.
    const moved = await stage.evaluate(async (node) => {
      /** @param {number | null} depth */
      const layer = (depth) => {
        const element = document.createElement('div')
        if (depth !== null) {
          element.className = 'depth'
          element.style.setProperty('--depth', String(depth))
        }
        Object.assign(element.style, { position: 'absolute', left: '50%', top: '50%', width: '10px', height: '10px' })
        node.append(element)
        return element
      }
      const layers = [layer(null), layer(1), layer(-1)]
      // A layer that comes later is told the lean before it is next painted, not while it is added.
      await new Promise((resolve) => requestAnimationFrame(resolve))
      const [flat, near, mirrored] = layers.map((element) => element.getBoundingClientRect())
      return {
        near: [near.left - flat.left, near.top - flat.top],
        mirrored: [mirrored.left - flat.left, mirrored.top - flat.top],
      }
    })
    const [right, up] = moved.near
    expect(right).toBeGreaterThan(1)
    expect(up).toBeCloseTo(-right / 2, 1)
    expect(moved.mirrored[0]).toBeCloseTo(-right, 1)
    expect(moved.mirrored[1]).toBeCloseTo(-up, 1)
  })

  // Every theme: a lesson in it, the band of ground that runs from edge to edge, and who stands near an edge.
  const SCENES = [
    { theme: 'space', lesson: 'numbers-rocket', band: '.ground', cast: '.buddy' },
    { theme: 'jungle', lesson: 'numbers-bananas', band: '.hills', cast: '.monkey' },
    { theme: 'pirate', lesson: 'numbers-lock', band: '.sand', cast: '.mascot-box' },
    { theme: 'winter', lesson: 'numbers-sled', band: '.snow', cast: '.bigtree' },
    { theme: 'night', lesson: 'numbers-sky', band: '.night__meadow', cast: '.night__gazer' },
    { theme: 'voyage', lesson: 'directions-ship', band: '.voyage__deck', cast: '.voyage__perch' },
  ]
  for (const { theme, lesson, band, cast } of SCENES) {
    test(`the ${theme} scene has depth, and leaning it shows no edge`, async ({ page }) => {
      /** How far each layer has shifted, and how the band and the cast lie in the scene. */
      const measure = () =>
        page.locator('.stage__scene').evaluate(
          (scene, [bandSelector, castSelector]) => {
            const box = scene.getBoundingClientRect()
            const rect = (/** @type {string} */ selector) =>
              /** @type {Element} */ (scene.querySelector(selector)).getBoundingClientRect()
            const ground = rect(bandSelector)
            const who = rect(castSelector)
            return {
              // `translate` reads "12px 3px", or "none" for a layer that stands still.
              shifts: [...scene.querySelectorAll('.depth')].map((layer) =>
                Math.round((parseFloat(getComputedStyle(layer).translate) || 0) * 10),
              ),
              bandLeft: ground.left - box.left,
              bandRight: box.right - ground.right,
              bandBottom: box.bottom - ground.bottom,
              castLeft: who.left - box.left,
              castRight: box.right - who.right,
            }
          },
          [band, cast],
        )
      for (const tilt of ['1,1', '-1,-1']) {
        await page.goto(`./?test=1&tilt=${tilt}#/lesson/${lesson}/0`)
        await expect(page.locator('.stage')).toHaveAttribute('data-expected', /.+/)
        const seen = await measure()
        // Far, middle and near at the least: three layers that shift by different amounts.
        expect(new Set(seen.shifts.filter((shift) => shift !== 0)).size, `layers at ${tilt}`).toBeGreaterThanOrEqual(3)
        expect(seen.bandLeft, `left end of the ground at ${tilt}`).toBeLessThanOrEqual(0.5)
        expect(seen.bandRight, `right end of the ground at ${tilt}`).toBeLessThanOrEqual(0.5)
        expect(seen.bandBottom, `foot of the ground at ${tilt}`).toBeLessThanOrEqual(0.5)
        expect(seen.castLeft, `cast at ${tilt}`).toBeGreaterThanOrEqual(-0.5)
        expect(seen.castRight, `cast at ${tilt}`).toBeGreaterThanOrEqual(-0.5)
      }
    })
  }

  test('without ?tilt= the picture stands straight in a test', async ({ page }) => {
    await page.goto('./?test=1#/lesson/numbers-lock/0')
    const stage = page.locator('.stage')
    await expect(stage).toHaveAttribute('data-expected', /.+/)
    const face = stage.locator('.tile__face').first()
    expect(await face.evaluate((node) => node.style.getPropertyValue('--lean-x'))).toBe('0.000')
  })
})

test.describe('the tilt in the parent corner', () => {
  test.beforeEach(async ({ page }) => {
    await stubSpeech(page)
    await useLang(page, 'uk')
  })

  test('a switch turns it off and on, and the choice is kept on the device', async ({ page }) => {
    const errors = watchErrors(page)
    await page.goto('./?test=1#/')
    await openParentCorner(page)
    const tilt = page.locator('.parents [data-action="tilt"]')
    await expect(tilt).toHaveAttribute('role', 'switch')
    await expect(tilt).toHaveText('Картинка рухається від нахилу')
    await expect(tilt).toHaveAttribute('aria-checked', 'true')

    await tilt.click()
    await expect(tilt).toHaveAttribute('aria-checked', 'false')
    expect(await savedTilt(page)).toBe(false)
    // The sound has its own switch.
    await expect(page.locator('.parents [data-action="sound"]')).toHaveAttribute('aria-checked', 'true')

    await page.reload()
    await openParentCorner(page)
    await expect(tilt).toHaveAttribute('aria-checked', 'false')
    await tilt.click()
    await expect(tilt).toHaveAttribute('aria-checked', 'true')
    expect(await savedTilt(page)).toBe(true)
    expect(errors).toEqual([])
  })

  test('the switch and what is under it are big enough for a thumb on the smallest phone', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('./?test=1#/')
    await openParentCorner(page)
    const tilt = page.locator('.parents [data-action="tilt"]')
    expect((await tilt.boundingBox())?.height).toBeGreaterThanOrEqual(56)
    const sheet = page.locator('.parents__sheet')
    expect(await sheet.evaluate((node) => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(0)
  })

  test('says so where the picture will not move: less motion was asked for', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('./?test=1#/')
    await openParentCorner(page)
    const note = page.locator('.parents [data-tilt-note]')
    await expect(note).toBeVisible()
    await expect(note).toHaveText('Цей пристрій не повідомляє про нахил: гра та сама, лише без руху картинки.')
    await expect(page.locator('.parents [data-action="tilt-ask"]')).toBeHidden()

    // Switched off there is nothing to explain.
    await page.locator('.parents [data-action="tilt"]').click()
    await expect(note).toBeHidden()
  })

  test('says so in a browser that does not know the sensor', async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(window, 'DeviceOrientationEvent', { value: undefined }))
    await page.goto('./?test=1#/')
    await openParentCorner(page)
    await expect(page.locator('.parents [data-tilt-note]')).toBeVisible()
  })

  test('where the device has to be asked, a button asks it from a real click and then goes away', async ({ page }) => {
    // An iPhone gives its motion sensor only when asked while a tap is being handled.
    await page.addInitScript(() => {
      /** @type {boolean[]} */
      const asked = []
      const Sensor = /** @type {any} */ (window).DeviceOrientationEvent ?? class extends Event {}
      Sensor.requestPermission = async () => {
        asked.push(navigator.userActivation ? navigator.userActivation.isActive : true)
        return 'granted'
      }
      Object.assign(window, { DeviceOrientationEvent: Sensor, __asked: asked })
    })
    await page.goto('./?test=1#/')
    await openParentCorner(page)
    const ask = page.locator('.parents [data-action="tilt-ask"]')
    await expect(ask).toBeVisible()
    await expect(ask).toHaveText('Дозволити датчик руху')
    expect((await ask.boundingBox())?.height).toBeGreaterThanOrEqual(56)
    await expect(page.locator('.parents [data-tilt-note]')).toBeHidden()

    await ask.click()
    await expect(ask).toBeHidden()
    expect(await page.evaluate(() => /** @type {any} */ (window).__asked)).toEqual([true])
    // The focus does not fall out of the sheet with the button.
    await expect(page.locator('.parents [data-action="tilt"]')).toBeFocused()
  })

  test('the button stays when the device says no, and is not shown while the tilt is switched off', async ({ page }) => {
    await page.addInitScript(() => {
      const Sensor = /** @type {any} */ (window).DeviceOrientationEvent ?? class extends Event {}
      Sensor.requestPermission = async () => 'denied'
      Object.assign(window, { DeviceOrientationEvent: Sensor })
    })
    await page.goto('./?test=1#/')
    await openParentCorner(page)
    const ask = page.locator('.parents [data-action="tilt-ask"]')
    await ask.click()
    await page.waitForTimeout(200)
    await expect(ask).toBeVisible()

    await page.locator('.parents [data-action="tilt"]').click()
    await expect(ask).toBeHidden()
  })
})
