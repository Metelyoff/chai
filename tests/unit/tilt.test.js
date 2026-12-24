import gsap from 'gsap'
import { describe, expect, it, vi } from 'vitest'
import { createScope } from '../../src/engine/scope.js'
import { createTilt, FULL_DEGREES } from '../../src/engine/tilt.js'
import { attachLean } from '../../src/kit/lean.js'

/**
 * A pretend browser: a motion sensor that reports what the test tells it, a screen that can be turned,
 * a page that can be hidden, and frames that run only when the test says so.
 *
 * @param {object} [options]
 * @param {boolean} [options.sensor] the browser knows `DeviceOrientationEvent`
 * @param {() => Promise<string>} [options.ask] the browser gives the sensor only after this was called (iOS)
 * @param {boolean} [options.reduce] the person asked for less motion
 * @param {number} [options.angle] how the screen is turned, `screen.orientation.angle`
 * @param {number} [options.legacy] the same in the old way, `window.orientation`; the new way is then missing
 */
function fakeWindow({ sensor = true, ask, reduce = false, angle = 0, legacy } = {}) {
  /** @type {Record<string, Set<(event: any) => void>>} */
  const heard = { deviceorientation: new Set(), visibilitychange: new Set() }
  /** @type {Map<number, (time: number) => void>} */
  const frames = new Map()
  let handle = 0
  let now = 0
  /** @param {string} type @param {(event: any) => void} listener */
  const listen = (type, listener) => void heard[type].add(listener)
  /** @param {string} type @param {(event: any) => void} listener */
  const forget = (type, listener) => void heard[type].delete(listener)

  const win = {
    DeviceOrientationEvent: sensor ? Object.assign(class {}, ask ? { requestPermission: ask } : {}) : undefined,
    screen: legacy === undefined ? { orientation: { angle } } : {},
    orientation: legacy,
    reduce,
    /** @param {string} query */
    matchMedia: (query) => ({ matches: win.reduce && query === '(prefers-reduced-motion: reduce)' }),
    addEventListener: listen,
    removeEventListener: forget,
    /** @param {(time: number) => void} callback */
    requestAnimationFrame(callback) {
      frames.set(++handle, callback)
      return handle
    },
    /** @param {number} id */
    cancelAnimationFrame: (id) => void frames.delete(id),
    document: { visibilityState: 'visible', addEventListener: listen, removeEventListener: forget },
  }

  return {
    win,
    /** The device reports how it is held, in degrees. @param {number | null} beta @param {number | null} gamma */
    hold(beta, gamma) {
      for (const listener of [...heard.deviceorientation]) listener({ alpha: 0, beta, gamma })
    },
    /** Sixty frames a second for so many seconds; only the frames that were asked for run. Returns how many did. */
    run(/** @type {number} */ seconds) {
      let ran = 0
      for (let i = 0; i < Math.round(seconds * 60); i++) {
        now += 1000 / 60
        const due = [...frames.values()]
        frames.clear()
        for (const callback of due) callback(now)
        ran += due.length
      }
      return ran
    },
    /** Time passes with no frame at all. @param {number} seconds */
    skip(seconds) {
      now += seconds * 1000
    },
    /** How many listeners the sensor has. */
    listening: () => heard.deviceorientation.size,
    /** How many frames are asked for. */
    waiting: () => frames.size,
    /** @param {boolean} visible */
    show(visible) {
      win.document.visibilityState = visible ? 'visible' : 'hidden'
      for (const listener of [...heard.visibilitychange]) listener({})
    },
    /** @param {number} next */
    turn(next) {
      win.screen = { orientation: { angle: next } }
    },
  }
}

/**
 * A tilt in a pretend browser, with the parent's switch on.
 * @param {ReturnType<typeof fakeWindow>} [browser]
 * @param {{ enabled?: () => boolean, still?: boolean }} [options]
 */
function make(browser = fakeWindow(), options = {}) {
  return createTilt(/** @type {any} */ ({ enabled: () => true, win: browser.win, ...options }))
}

/** Listen to a tilt and keep what it said. @param {import('../../src/engine/tilt.js').Tilt} tilt */
function follow(tilt) {
  /** @type {import('../../src/engine/tilt.js').Lean[]} */
  const said = []
  const stop = tilt.subscribe((lean) => said.push(lean))
  return {
    said,
    stop,
    get lean() {
      return said[said.length - 1]
    },
  }
}

describe('the camera of the tilt', () => {
  it('tells a new listener where the picture leans now, and again when it is moved', () => {
    const tilt = make()
    tilt.set(0.5, -0.25)
    const seen = follow(tilt)
    expect(seen.said).toEqual([{ x: 0.5, y: -0.25 }])
    tilt.set(-1, 1)
    expect(seen.said).toEqual([
      { x: 0.5, y: -0.25 },
      { x: -1, y: 1 },
    ])
    // The same place again is not news.
    tilt.set(-1, 1)
    expect(seen.said).toHaveLength(2)
  })

  it('stops telling a listener that left', () => {
    const tilt = make()
    const seen = follow(tilt)
    seen.stop()
    tilt.set(1, 1)
    expect(seen.said).toEqual([{ x: 0, y: 0 }])
  })

  it('looks aside and comes back to where it was put', () => {
    const tilt = make()
    tilt.set(0.25, 0)
    const seen = follow(tilt)
    const sway = tilt.sway({ x: 0.5, y: -0.5, duration: 1 }).pause()
    // Two fifths of the time to get there, the rest to come back.
    sway.time(0.4)
    expect(seen.lean).toEqual({ x: 0.75, y: -0.5 })
    sway.time(1)
    expect(seen.lean).toEqual({ x: 0.25, y: 0 })
  })

  it('takes 0.9 seconds for a sway unless told otherwise', () => {
    const tilt = make()
    expect(tilt.sway({ x: 0.5 }).pause().duration()).toBeCloseTo(0.9, 5)
    expect(tilt.sway({ x: 0.5, duration: 2 }).pause().duration()).toBeCloseTo(2, 5)
  })

  it('adds two sways that overlap instead of letting them fight', () => {
    const tilt = make()
    const seen = follow(tilt)
    const first = tilt.sway({ x: 0.25, duration: 1 }).pause()
    const second = tilt.sway({ x: 0.5, y: 0.5, duration: 1 }).pause()
    first.time(0.4)
    second.time(0.4)
    expect(seen.lean).toEqual({ x: 0.75, y: 0.5 })
    // The first one is back; the second is still aside and must not be dragged home with it.
    first.time(1)
    expect(seen.lean).toEqual({ x: 0.5, y: 0.5 })
    second.time(1)
    expect(seen.lean).toEqual({ x: 0, y: 0 })
  })

  it('comes back to the place the camera was moved to during a sway', () => {
    const tilt = make()
    const seen = follow(tilt)
    const sway = tilt.sway({ x: 0.5, duration: 1 }).pause()
    sway.time(0.4)
    tilt.set(0, 0.25)
    expect(seen.lean).toEqual({ x: 0.5, y: 0.25 })
    sway.time(1)
    expect(seen.lean).toEqual({ x: 0, y: 0.25 })
  })

  it('never leans further than the edge of its range', () => {
    const tilt = make()
    tilt.set(0.75, -0.75)
    const seen = follow(tilt)
    const sway = tilt.sway({ x: 0.75, y: -0.75, duration: 1 }).pause()
    sway.time(0.4)
    expect(seen.lean).toEqual({ x: 1, y: -1 })
    sway.time(1)
    expect(seen.lean).toEqual({ x: 0.75, y: -0.75 })
  })

  it('comes back by itself when the animation a sway is part of was cut short', () => {
    const tilt = make()
    tilt.set(0.25, 0)
    const seen = follow(tilt)
    // The way a theme uses it: inside its own timeline, which is killed when the child goes home.
    const scene = gsap.timeline({ paused: true }).add(tilt.sway({ x: 0.5, duration: 1 }), 0)
    scene.time(0.4)
    expect(seen.lean).toEqual({ x: 0.75, y: 0 })
    scene.kill()
    gsap.ticker.tick()
    expect(seen.lean).toEqual({ x: 0.25, y: 0 })
  })

  it('keeps a paused sway aside: it is not over', () => {
    const tilt = make()
    const seen = follow(tilt)
    const sway = tilt.sway({ x: 0.5, duration: 1 }).pause()
    sway.time(0.4)
    gsap.ticker.tick()
    expect(seen.lean).toEqual({ x: 0.5, y: 0 })
    sway.time(1)
  })
})

describe('what the tilt says about the sensor', () => {
  it('is on where the browser has the sensor and gives it without asking', () => {
    expect(make().status()).toBe('on')
  })

  it('is off when the parent switched it off, whatever the device can do', () => {
    expect(make(fakeWindow(), { enabled: () => false }).status()).toBe('off')
    expect(make(fakeWindow({ sensor: false }), { enabled: () => false }).status()).toBe('off')
  })

  it('is unsupported in a browser without the sensor, and where there is no browser at all', () => {
    expect(make(fakeWindow({ sensor: false })).status()).toBe('unsupported')
    expect(createTilt({ enabled: () => true }).status()).toBe('unsupported')
  })

  it('needs permission where the browser wants to be asked, until it said yes in this page', async () => {
    const ask = vi.fn(async () => 'granted')
    const tilt = make(fakeWindow({ ask }))
    expect(tilt.status()).toBe('needs-permission')
    await expect(tilt.request()).resolves.toBe(true)
    expect(tilt.status()).toBe('on')
  })

  it('asks inside the call itself, so that the click it came from still counts', () => {
    const ask = vi.fn(async () => 'granted')
    const tilt = make(fakeWindow({ ask }))
    tilt.request()
    expect(ask).toHaveBeenCalledTimes(1)
  })

  it('still needs permission after a no', async () => {
    const tilt = make(fakeWindow({ ask: async () => 'denied' }))
    await expect(tilt.request()).resolves.toBe(false)
    expect(tilt.status()).toBe('needs-permission')
  })

  it('takes a refusal to even ask for a no', async () => {
    // Outside a tap the browser rejects; a broken one may throw on the spot.
    const rejecting = make(fakeWindow({ ask: async () => Promise.reject(new Error('NotAllowedError')) }))
    await expect(rejecting.request()).resolves.toBe(false)
    const throwing = make(
      fakeWindow({
        ask: () => {
          throw new Error('broken')
        },
      }),
    )
    await expect(throwing.request()).resolves.toBe(false)
    expect(throwing.status()).toBe('needs-permission')
  })

  it('does not ask again once it was allowed', async () => {
    const ask = vi.fn(async () => 'granted')
    const tilt = make(fakeWindow({ ask }))
    await tilt.request()
    await expect(tilt.request()).resolves.toBe(true)
    expect(ask).toHaveBeenCalledTimes(1)
  })

  it('answers a request with whether the sensor is read, where there is nothing to ask', async () => {
    await expect(make().request()).resolves.toBe(true)
    await expect(make(fakeWindow({ sensor: false })).request()).resolves.toBe(false)
    await expect(make(fakeWindow(), { enabled: () => false }).request()).resolves.toBe(false)
  })

  it('is not read after a yes while the parent keeps it switched off', async () => {
    let on = false
    const tilt = make(fakeWindow({ ask: async () => 'granted' }), { enabled: () => on })
    await expect(tilt.request()).resolves.toBe(false)
    expect(tilt.status()).toBe('off')
    on = true
    expect(tilt.status()).toBe('on')
  })
})

describe('when the tilt reads the sensor', () => {
  it('listens to it only while somebody listens to the tilt', () => {
    const browser = fakeWindow()
    const tilt = make(browser)
    expect(browser.listening()).toBe(0)
    const first = follow(tilt)
    const second = follow(tilt)
    expect(browser.listening()).toBe(1)
    first.stop()
    expect(browser.listening()).toBe(1)
    second.stop()
    expect(browser.listening()).toBe(0)
  })

  it('does not listen while the page is hidden', () => {
    const browser = fakeWindow()
    const tilt = make(browser)
    browser.show(false)
    const seen = follow(tilt)
    expect(browser.listening()).toBe(0)
    browser.show(true)
    expect(browser.listening()).toBe(1)
    browser.show(false)
    expect(browser.listening()).toBe(0)
    // Nobody is left to care whether the page comes back.
    seen.stop()
    browser.show(true)
    expect(browser.listening()).toBe(0)
  })

  it('does not listen while the parent has it switched off, and learns of the switch when asked for its status', () => {
    let on = false
    const browser = fakeWindow()
    const tilt = make(browser, { enabled: () => on })
    follow(tilt)
    expect(browser.listening()).toBe(0)
    on = true
    expect(tilt.status()).toBe('on')
    expect(browser.listening()).toBe(1)
    on = false
    expect(tilt.status()).toBe('off')
    expect(browser.listening()).toBe(0)
  })

  it('learns that it was switched off from the next reading too', () => {
    let on = true
    const browser = fakeWindow()
    const tilt = make(browser, { enabled: () => on })
    follow(tilt)
    browser.hold(0, 0)
    expect(browser.listening()).toBe(1)
    on = false
    browser.hold(0, 30)
    expect(browser.listening()).toBe(0)
  })

  it('asks for no frame while the device has nothing to report', () => {
    const browser = fakeWindow()
    follow(make(browser))
    expect(browser.waiting()).toBe(0)
    expect(browser.run(1)).toBe(0)
  })

  it('stops asking for frames once the picture has settled, and starts again only when the device really moves', () => {
    const browser = fakeWindow()
    const seen = follow(make(browser))
    browser.hold(0, 0)
    browser.hold(0, 30)
    expect(browser.waiting()).toBe(1)
    browser.run(60)
    expect(browser.waiting()).toBe(0)
    expect(seen.lean).toEqual({ x: 0, y: 0 })

    // A sensor repeats itself sixty times a second, and trembles a little while lying on a table.
    browser.hold(0, 30)
    browser.hold(0.1, 29.9)
    expect(browser.waiting()).toBe(0)
    browser.hold(0, 33)
    expect(browser.waiting()).toBe(1)
  })

  it('drops the frame it asked for when the last listener leaves or the page is hidden', () => {
    const browser = fakeWindow()
    const seen = follow(make(browser))
    browser.hold(0, 0)
    browser.hold(0, 30)
    browser.show(false)
    expect(browser.waiting()).toBe(0)
    browser.show(true)
    browser.hold(0, 0)
    browser.hold(0, 30)
    expect(browser.waiting()).toBe(1)
    seen.stop()
    expect(browser.waiting()).toBe(0)
  })

  it('goes back to where the camera is when the parent switches it off', () => {
    let on = true
    const browser = fakeWindow()
    const tilt = make(browser, { enabled: () => on })
    tilt.set(-0.5, 0.25)
    const seen = follow(tilt)
    browser.hold(0, 0)
    browser.hold(0, 30)
    browser.run(1)
    expect(seen.lean.x).toBeCloseTo(0.5, 2)
    on = false
    tilt.status()
    browser.run(3)
    expect(seen.lean).toEqual({ x: -0.5, y: 0.25 })
    expect(browser.waiting()).toBe(0)
  })

  it('adds the device and the camera, and stops at the edge of the range', () => {
    const browser = fakeWindow()
    const tilt = make(browser)
    tilt.set(0.5, 0)
    const seen = follow(tilt)
    browser.hold(0, 0)
    browser.hold(0, 30)
    browser.run(1)
    expect(seen.lean).toEqual({ x: 1, y: 0 })
  })

  it('is unsupported once the browser answers with an empty reading, and on again when a real one comes', () => {
    const browser = fakeWindow()
    const tilt = make(browser)
    const seen = follow(tilt)
    // What a laptop without the sensor sends, once.
    browser.hold(null, null)
    expect(tilt.status()).toBe('unsupported')
    expect(browser.waiting()).toBe(0)
    expect(seen.said).toEqual([{ x: 0, y: 0 }])
    browser.hold(10, 0)
    expect(tilt.status()).toBe('on')
  })

  it('takes a reading that comes without asking for a yes', () => {
    const browser = fakeWindow({ ask: async () => 'denied' })
    const tilt = make(browser)
    follow(tilt)
    expect(tilt.status()).toBe('needs-permission')
    browser.hold(10, 0)
    expect(tilt.status()).toBe('on')
  })

  it('listens anew after a yes, for a browser that reports only to listeners added after it', async () => {
    const browser = fakeWindow({ ask: async () => 'granted' })
    const added = vi.spyOn(browser.win, 'addEventListener')
    const tilt = make(browser)
    follow(tilt)
    expect(added).toHaveBeenCalledTimes(1)
    await tilt.request()
    expect(added).toHaveBeenCalledTimes(2)
    expect(browser.listening()).toBe(1)
  })
})

describe('how the tilt reads the way the device is held', () => {
  /**
   * The lean a second after the device went from one way of being held to another.
   * @param {ReturnType<typeof fakeWindow>} browser
   * @param {[number, number]} from beta and gamma at rest
   * @param {[number, number]} to beta and gamma after the move
   */
  function leanAfter(browser, from, to) {
    const seen = follow(make(browser))
    browser.hold(...from)
    browser.run(0.1)
    browser.hold(...to)
    browser.run(1)
    return seen.lean
  }

  // Beta is the top edge coming up towards the person, gamma the right edge of the device going down.
  // Worked out by hand for a device lying flat and turned by `angle` under a screen that stays upright:
  // which edge of the device is the right edge of the screen, and which is its top.
  it.each([
    { name: 'upright', browser: { angle: 0 }, rightDown: [0, 30], topAway: [-30, 0] },
    { name: 'turned left', browser: { angle: 90 }, rightDown: [30, 0], topAway: [0, 30] },
    { name: 'upside down', browser: { angle: 180 }, rightDown: [0, -30], topAway: [30, 0] },
    { name: 'turned right', browser: { angle: 270 }, rightDown: [-30, 0], topAway: [0, -30] },
    { name: 'turned left, asked the old way', browser: { legacy: 90 }, rightDown: [30, 0], topAway: [0, 30] },
    { name: 'turned right, asked the old way', browser: { legacy: -90 }, rightDown: [-30, 0], topAway: [0, -30] },
    { name: 'that does not say how it is turned', browser: { legacy: undefined, angle: undefined }, rightDown: [0, 30], topAway: [-30, 0] },
  ])('with a screen $name: its right edge down is +x, its top edge away is +y', ({ browser, rightDown, topAway }) => {
    const [b, g] = /** @type {[number, number]} */ (rightDown)
    const [b2, g2] = /** @type {[number, number]} */ (topAway)
    const right = leanAfter(fakeWindow(browser), [0, 0], [b, g])
    expect(right.x).toBeCloseTo(1, 2)
    expect(right.y).toBeCloseTo(0, 2)
    const left = leanAfter(fakeWindow(browser), [0, 0], [-b, -g])
    expect(left.x).toBeCloseTo(-1, 2)
    expect(left.y).toBeCloseTo(0, 2)
    const away = leanAfter(fakeWindow(browser), [0, 0], [b2, g2])
    expect(away.x).toBeCloseTo(0, 2)
    expect(away.y).toBeCloseTo(1, 2)
    const near = leanAfter(fakeWindow(browser), [0, 0], [-b2, -g2])
    expect(near.x).toBeCloseTo(0, 2)
    expect(near.y).toBeCloseTo(-1, 2)
  })

  it('leans about half the way for half of the full tilt', () => {
    const browser = fakeWindow()
    const seen = follow(make(browser))
    browser.hold(0, 0)
    browser.run(0.1)
    browser.hold(0, FULL_DEGREES / 2)
    browser.run(0.5)
    // A little under a half: the picture is already on its slow way back to rest.
    expect(seen.lean.x).toBeGreaterThan(0.38)
    expect(seen.lean.x).toBeLessThan(0.51)
    expect(seen.lean.y).toBeCloseTo(0, 5)
  })

  it('reads a device that is held upright as well as one that lies flat', () => {
    // The top edge tips away from the person.
    const away = leanAfter(fakeWindow(), [90, 0], [60, 0])
    expect(away.x).toBeCloseTo(0, 2)
    expect(away.y).toBeCloseTo(1, 2)
    // Turned like a steering wheel, clockwise by 30°: the sensor calls this pose beta 60, gamma 90.
    const wheel = leanAfter(fakeWindow(), [90, 0], [60, 90])
    expect(wheel.x).toBeCloseTo(1, 2)
    expect(wheel.y).toBeCloseTo(0, 2)
    const back = leanAfter(fakeWindow(), [90, 0], [60, -90])
    expect(back.x).toBeCloseTo(-1, 2)
  })

  it('does not jump where the numbers of the sensor do: upright, a turn of one degree throws gamma from 0 to 90', () => {
    const lean = leanAfter(fakeWindow(), [90, 0], [89, 90])
    expect(lean.x).toBeGreaterThan(0)
    expect(lean.x).toBeLessThan(0.1)
    expect(lean.y).toBeCloseTo(0, 2)
  })

  it('takes the way the device is held at first for rest', () => {
    const browser = fakeWindow()
    const seen = follow(make(browser))
    browser.hold(50, -20)
    browser.run(1)
    expect(seen.said).toEqual([{ x: 0, y: 0 }])
  })

  it('follows a sudden move over several frames, not at once', () => {
    const browser = fakeWindow()
    const seen = follow(make(browser))
    browser.hold(0, 0)
    browser.run(0.1)
    browser.hold(0, 30)
    /** @type {number[]} */
    const steps = []
    for (let frame = 0; frame < 10; frame++) {
      browser.run(1 / 60)
      steps.push(seen.lean.x)
    }
    expect(steps[0]).toBeGreaterThan(0)
    expect(steps[0]).toBeLessThan(0.3)
    expect(steps[9]).toBeLessThan(1)
    for (let frame = 1; frame < 10; frame++) expect(steps[frame]).toBeGreaterThan(steps[frame - 1])
  })

  it('takes a new way of holding for rest within a few seconds, not at once and not never', () => {
    const browser = fakeWindow()
    const seen = follow(make(browser))
    browser.hold(0, 0)
    browser.run(0.1)
    browser.hold(0, 10)
    browser.run(2)
    expect(seen.lean.x).toBeGreaterThan(0.3)
    browser.run(10)
    expect(seen.lean.x).toBeLessThan(0.1)
    browser.run(30)
    expect(seen.lean).toEqual({ x: 0, y: 0 })
    // What used to be rest now leans the other way.
    browser.hold(0, 0)
    browser.run(0.5)
    expect(seen.lean.x).toBeLessThan(-0.4)
  })

  it('starts from rest again when the screen is turned', () => {
    const browser = fakeWindow()
    const seen = follow(make(browser))
    browser.hold(0, 0)
    browser.run(0.1)
    browser.hold(-10, 50)
    browser.run(0.5)
    expect(seen.lean.x).toBeCloseTo(1, 1)
    browser.turn(90)
    browser.hold(-10, 50)
    browser.run(1)
    expect(seen.lean.x).toBeCloseTo(0, 2)
    expect(seen.lean.y).toBeCloseTo(0, 2)
  })

  it('starts from rest again after the page was hidden', () => {
    const browser = fakeWindow()
    const seen = follow(make(browser))
    browser.hold(0, 0)
    browser.run(0.1)
    browser.hold(0, 30)
    browser.run(0.5)
    expect(seen.lean.x).toBeGreaterThan(0.9)
    browser.show(false)
    browser.show(true)
    // The device comes back held in quite another way.
    browser.hold(70, -40)
    browser.run(1)
    expect(seen.lean.x).toBeCloseTo(0, 2)
    expect(seen.lean.y).toBeCloseTo(0, 2)
  })

  it('comes to rest when the device is turned right over, face down', () => {
    const browser = fakeWindow()
    const seen = follow(make(browser))
    browser.hold(0, 0)
    browser.run(0.1)
    browser.hold(180, 0)
    browser.run(60)
    expect(seen.lean).toEqual({ x: 0, y: 0 })
    expect(browser.waiting()).toBe(0)
    // And it still answers a move from there.
    browser.hold(180, 30)
    browser.run(1)
    expect(Math.abs(seen.lean.x)).toBeCloseTo(1, 2)
  })

  it('is where regular frames would have brought it after a frame that came late', () => {
    /** @param {(browser: ReturnType<typeof fakeWindow>) => void} threeSeconds */
    const leanAfterThreeSeconds = (threeSeconds) => {
      const browser = fakeWindow()
      const seen = follow(make(browser))
      browser.hold(0, 0)
      browser.run(0.1)
      browser.hold(0, FULL_DEGREES / 2)
      browser.run(1 / 60)
      threeSeconds(browser)
      return seen.lean.x
    }
    const regular = leanAfterThreeSeconds((browser) => browser.run(3))
    // The browser was busy: one single frame, three seconds after the last.
    const late = leanAfterThreeSeconds((browser) => {
      browser.skip(3 - 1 / 60)
      browser.run(1 / 60)
    })
    // Half of the full tilt, three of the four seconds it takes to become rest: about a quarter.
    expect(regular).toBeGreaterThan(0.2)
    expect(regular).toBeLessThan(0.28)
    expect(Math.abs(late - regular)).toBeLessThan(0.02)
  })
})

describe('a tilt that must hold still', () => {
  it('in test mode: no sensor and no sway, but the camera can still be put aside', () => {
    const browser = fakeWindow()
    const tilt = make(browser, { still: true })
    const seen = follow(tilt)
    expect(browser.listening()).toBe(0)
    const sway = tilt.sway({ x: 0.5 })
    expect(sway.duration()).toBe(0)
    sway.progress(1)
    expect(seen.said).toEqual([{ x: 0, y: 0 }])
    tilt.set(0.5, -0.5)
    expect(seen.lean).toEqual({ x: 0.5, y: -0.5 })
  })

  it('with the parent\'s switch off: no sway either, and one again when it is back on', () => {
    let on = false
    const tilt = make(fakeWindow(), { enabled: () => on })
    const seen = follow(tilt)
    const sway = tilt.sway({ x: 0.5 })
    expect(sway.duration()).toBe(0)
    sway.progress(1)
    expect(seen.said).toEqual([{ x: 0, y: 0 }])
    on = true
    expect(tilt.sway({ x: 0.5 }).pause().duration()).toBeCloseTo(0.9, 5)
  })

  it('for somebody who asked for less motion: no sensor, no sway, and it says so', () => {
    const browser = fakeWindow({ reduce: true })
    const tilt = make(browser)
    const seen = follow(tilt)
    expect(tilt.status()).toBe('unsupported')
    expect(browser.listening()).toBe(0)
    expect(tilt.sway({ x: 0.5 }).duration()).toBe(0)
    tilt.set(0.5, -0.5)
    expect(seen.lean).toEqual({ x: 0.5, y: -0.5 })
  })

  it('lets the parent switch win over the wish for less motion in what it says', () => {
    expect(make(fakeWindow({ reduce: true }), { enabled: () => false }).status()).toBe('off')
  })

  it('learns of the wish for less motion when the page comes back from the settings', () => {
    const browser = fakeWindow()
    const tilt = make(browser)
    follow(tilt)
    expect(browser.listening()).toBe(1)
    browser.show(false)
    browser.win.reduce = true
    browser.show(true)
    expect(browser.listening()).toBe(0)
    expect(tilt.status()).toBe('unsupported')
  })
})

describe('a screen that leans with the tilt', () => {
  /**
   * A screen in a pretend page with one layer that has depth. A layer only writes down which
   * properties were set on it, in order; `written` is what the first layer got.
   */
  function attach() {
    /** @param {[string, string][]} log */
    const layer = (log = []) => {
      /** @type {Map<string, string>} */
      const values = new Map()
      return {
        log,
        style: {
          setProperty: (/** @type {string} */ name, /** @type {string} */ value) => {
            values.set(name, value)
            log.push([name, value])
          },
          getPropertyValue: (/** @type {string} */ name) => values.get(name) ?? '',
        },
      }
    }
    /** @type {[string, string][]} */
    const written = []
    /** @type {[string, string][]} */
    const onScreen = []
    /** The layers by their class, as the page would find them: the lists follow what is added. */
    const layers = { depth: [layer(written)], leans: /** @type {ReturnType<typeof layer>[]} */ ([]) }
    const element = {
      style: { setProperty: (/** @type {string} */ name, /** @type {string} */ value) => onScreen.push([name, value]) },
      getElementsByClassName: (/** @type {'depth' | 'leans'} */ name) => layers[name] ?? [],
    }
    /** What the page tells when something was added to the screen. @type {(() => void) | undefined} */
    let changed
    let watching = 0
    const watch = (/** @type {unknown} */ _screen, /** @type {() => void} */ tell) => {
      changed = tell
      watching++
      return () => watching--
    }
    const tilt = make()
    const scope = createScope()
    return {
      tilt,
      scope,
      written,
      onScreen,
      layers,
      layer,
      watching: () => watching,
      /** Something was added to the screen. */
      grew: () => changed?.(),
      go: () => attachLean(/** @type {any} */ (element), { ctx: { tilt }, scope, watch }),
      /** What was written since the last look. */
      fresh: () => written.splice(0),
    }
  }

  it('writes the lean on every layer that asks for it, and never on the screen itself', () => {
    const screen = attach()
    const second = screen.layer()
    const glint = screen.layer()
    screen.layers.depth.push(second)
    screen.layers.leans.push(glint)
    screen.tilt.set(0.5, 0)
    screen.go()
    const all = [
      ['--lean-x', '0.500'],
      ['--lean-y', '0.000'],
    ]
    expect(screen.written).toEqual(all)
    expect(second.log).toEqual(all)
    expect(glint.log).toEqual(all)
    // A property on the screen would make the browser work out the style of everything in it.
    expect(screen.onScreen).toEqual([])
  })

  it('gives a layer that comes later the lean the picture has, and the others nothing twice', () => {
    const screen = attach()
    screen.tilt.set(1, 0.25)
    screen.go()
    screen.fresh()
    const late = screen.layer()
    screen.layers.depth.push(late)
    screen.grew()
    expect(late.log).toEqual([
      ['--lean-x', '1.000'],
      ['--lean-y', '0.250'],
    ])
    expect(screen.fresh()).toEqual([])
    // From then on it moves with the rest.
    screen.tilt.set(0, 0.25)
    expect(late.log.at(-1)).toEqual(['--lean-x', '0.000'])
  })

  it('stops watching the screen when it is left', () => {
    const screen = attach()
    screen.go()
    expect(screen.watching()).toBe(1)
    screen.scope.dispose()
    expect(screen.watching()).toBe(0)
  })

  it('says where the picture leans as soon as it is attached', () => {
    const screen = attach()
    screen.tilt.set(1, -0.5)
    screen.go()
    expect(screen.written).toEqual([
      ['--lean-x', '1.000'],
      ['--lean-y', '-0.500'],
    ])
  })

  it('writes only the property that changed', () => {
    const screen = attach()
    screen.go()
    expect(screen.fresh()).toEqual([
      ['--lean-x', '0.000'],
      ['--lean-y', '0.000'],
    ])
    screen.tilt.set(0, 0.25)
    expect(screen.fresh()).toEqual([['--lean-y', '0.250']])
    screen.tilt.set(-0.5, 0.25)
    expect(screen.fresh()).toEqual([['--lean-x', '-0.500']])
  })

  it('writes nothing for a move too small to see, and a whole step once it shows', () => {
    const screen = attach()
    screen.go()
    screen.fresh()
    // Every write makes the browser go through the whole screen again.
    screen.tilt.set(0.003, -0.003)
    screen.tilt.set(0.007, -0.007)
    expect(screen.fresh()).toEqual([])
    screen.tilt.set(0.008, -0.008)
    expect(screen.fresh()).toEqual([
      ['--lean-x', '0.010'],
      ['--lean-y', '-0.010'],
    ])
  })

  it('does not write on every frame when a hand trembles across the middle between two steps', () => {
    const screen = attach()
    screen.go()
    screen.tilt.set(0.01, 0)
    screen.fresh()
    for (const x of [0.0149, 0.0151, 0.0148, 0.0152, 0.0149, 0.0151]) screen.tilt.set(x, 0)
    expect(screen.fresh()).toEqual([])
    // A real move is still followed, step by step and both ways.
    screen.tilt.set(0.018, 0)
    expect(screen.fresh()).toEqual([['--lean-x', '0.020']])
    screen.tilt.set(0.012, 0)
    expect(screen.fresh()).toEqual([['--lean-x', '0.010']])
  })

  it('lands exactly where the picture comes to rest', () => {
    const screen = attach()
    screen.go()
    for (const x of [0.3, 0.1, 0.03, 0.012, 0.006, 0.004, 0]) screen.tilt.set(x, 0)
    expect(screen.written.at(-1)).toEqual(['--lean-x', '0.000'])
    for (const x of [0.5, 0.9, 0.99, 0.996, 1]) screen.tilt.set(x, 0)
    expect(screen.written.at(-1)).toEqual(['--lean-x', '1.000'])
    for (const x of [-0.996, -1]) screen.tilt.set(x, 0)
    expect(screen.written.at(-1)).toEqual(['--lean-x', '-1.000'])
  })

  it('never writes a minus before a zero', () => {
    const screen = attach()
    screen.go()
    screen.tilt.set(-0.3, 0)
    screen.tilt.set(-0.001, 0)
    expect(screen.written.at(-1)).toEqual(['--lean-x', '0.000'])
  })

  it('stops when the screen is left', () => {
    const screen = attach()
    screen.go()
    screen.fresh()
    screen.scope.dispose()
    screen.tilt.set(1, 1)
    expect(screen.fresh()).toEqual([])
  })
})
