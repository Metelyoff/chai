import gsap from 'gsap'

/**
 * Where the picture leans: `x` and `y` each from −1 to 1. Positive `x` is the right edge of the
 * device going down, positive `y` its top edge going away. 0 is the device as it is usually held.
 * @typedef {{ x: number, y: number }} Lean
 */

/**
 * - `on`                the sensor is read
 * - `off`               the parent switched it off
 * - `needs-permission`  the device gives the sensor only after a tap on a button (iOS): call `request`
 * - `unsupported`       there is no sensor, or the person asked for less motion
 * @typedef {'on' | 'off' | 'needs-permission' | 'unsupported'} TiltStatus
 */

/**
 * How the device is held, and a "camera" that can look aside by itself. The two add up to one lean,
 * which the screens draw as depth (see `src/kit/lean.js`). It is decoration only: nothing in a
 * lesson may depend on it, and a device without a sensor loses nothing but the wobble.
 *
 * @typedef {object} Tilt
 * @property {() => TiltStatus} status
 * @property {() => Promise<boolean>} request ask the device for its sensor. Call it straight from a
 *   `click` of a real button; resolves true when the sensor is read from now on
 * @property {(listener: (lean: Lean) => void) => () => void} subscribe hear the lean now and whenever it
 *   changes; returns how to stop. The sensor works only while somebody listens
 * @property {(to: { x?: number, y?: number, duration?: number }) => gsap.core.Timeline} sway the camera
 *   looks aside by `x`, `y` and comes back, in `duration` seconds (default 0.9). Play it or put it in
 *   a timeline. Empty in test mode, for people who asked for less motion and with the parent's switch off
 * @property {(x: number, y: number) => void} set hold the camera aside for good (`?tilt=x,y`, tests)
 */

/**
 * What the tilt asks of the browser. The real `window` fits; the tests pass a small pretend one.
 * @typedef {object} TiltWindow
 * @property {(type: string, listener: (event: any) => void) => void} addEventListener
 * @property {(type: string, listener: (event: any) => void) => void} removeEventListener
 * @property {(callback: (time: number) => void) => number} requestAnimationFrame
 * @property {(handle: number) => void} cancelAnimationFrame
 * @property {{ requestPermission?: () => Promise<string> }} [DeviceOrientationEvent] missing: no sensor.
 *   With `requestPermission` the sensor is given only after that was called from a tap (iOS)
 * @property {{ orientation?: { angle?: number } }} [screen] how the screen is turned, in degrees
 * @property {number} [orientation] the same in the old way (iOS before 16.4): 0, 90, −90 or 180
 * @property {(query: string) => { matches: boolean }} [matchMedia]
 * @property {{ visibilityState: string, addEventListener: TiltWindow['addEventListener'], removeEventListener: TiltWindow['removeEventListener'] }} document
 */

/** Which way is up, as the screen sees it: along its right edge, along its top edge, out of it. @typedef {[number, number, number]} Up */

/** Degrees of tilt at which the picture leans all the way. Few, so that a small move of the hand already shows. */
export const FULL_DEGREES = 12
/** The same as a sine: see `upOf`. */
const FULL = Math.sin((FULL_DEGREES * Math.PI) / 180)
/** Seconds the picture takes to catch up with the device: it irons out a trembling hand and a jumpy sensor. */
const FOLLOW = 0.12
/** Seconds after which a new way of holding the device has mostly become "rest". */
const SETTLE = 4
/** A lean under this is not drawn (a screen draws steps of 0.01, see `src/kit/lean.js`): the picture has arrived. */
const ARRIVED = 0.004
/** Degrees a resting device has to move before its frames start again: more than a sensor trembles on a table. */
const NUDGE = 0.25
/** Cosine and sine of a screen turned by 0, 1, 2 and 3 quarters. */
const QUARTERS = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
]

/** @param {number} value */
const clamp = (value) => Math.max(-1, Math.min(1, value))

/**
 * The direction of "up" for a reading of the sensor.
 *
 * Why not beta and gamma as they are: they are angles taken one after another, and where the device
 * stands upright they jump (turn it by one degree like a steering wheel and gamma goes from 0 to 90).
 * The direction they describe never jumps, in whatever way the device is held. The compass (alpha)
 * does not change it, so it is not read at all.
 *
 * @param {number} beta degrees: the top edge of the device coming up towards the person
 * @param {number} gamma degrees: the right edge of the device going down
 * @param {number} quarter how many quarter turns the screen is turned on the device
 * @returns {Up}
 */
function upOf(beta, gamma, quarter) {
  const b = (beta * Math.PI) / 180
  const g = (gamma * Math.PI) / 180
  // Along the edges of the device itself...
  const x = -Math.sin(g) * Math.cos(b)
  const y = Math.sin(b)
  // ...and along the edges of the picture, which the browser has turned to stay upright.
  const [cos, sin] = QUARTERS[quarter]
  return [x * cos - y * sin, x * sin + y * cos, Math.cos(g) * Math.cos(b)]
}

/** @param {gsap.core.Animation} animation is it still part of what GSAP plays? A killed one is not. */
function attached(animation) {
  let top = animation
  while (top.parent) top = top.parent
  return top === gsap.globalTimeline
}

/**
 * @param {object} options
 * @param {() => boolean} options.enabled the parent's switch
 * @param {boolean} [options.still] nothing moves by itself (test mode): no sensor, no sway. `status`
 *   and `request` still answer for the device, so the parent corner can be tested
 * @param {TiltWindow} [options.win] the browser; the tests pass a pretend one
 * @returns {Tilt}
 */
export function createTilt({
  enabled,
  still = false,
  win = typeof window === 'undefined' ? undefined : /** @type {any} */ (window),
}) {
  const Orientation = win?.DeviceOrientationEvent

  // ── the camera ──────────────────────────────────────────────────────
  /** Where `set` holds the camera. */
  const held = { x: 0, y: 0 }
  /**
   * The sways in flight, and how far each has the camera aside right now. Every sway moves a number
   * of its own and the camera is their sum, so two of them at once add up instead of fighting.
   * @type {Map<gsap.core.Timeline, Lean>}
   */
  const sways = new Map()

  // ── the device ──────────────────────────────────────────────────────
  /** How far the device has the picture leaning: what the sensor says, smoothed. */
  const sensor = { x: 0, y: 0 }
  /** The sensor is listened to right now. */
  let reading = false
  /** The browser said yes to the sensor in this page. Whether it remembers that next time is not known. */
  let granted = false
  /** The browser answered with an empty reading: it knows the sensor but the device has none. */
  let absent = false
  /** Where up is now, and where it is when the device is held the usual way. @type {Up | undefined} */
  let up
  /** @type {Up | undefined} */
  let level
  /** How the screen was turned at the last reading. */
  let quarter = 0
  /** The reading at which the picture came to rest: the device has to leave it for the frames to start again. */
  let calmBeta = NaN
  let calmGamma = NaN
  /** The frame that is asked for, and when the one before it ran. @type {number | undefined} */
  let frameId
  /** @type {number | undefined} */
  let frameTime

  /** @type {Set<(lean: Lean) => void>} */
  const listeners = new Set()
  let last = { x: 0, y: 0 }

  /** @returns {Lean} */
  function lean() {
    let x = sensor.x + held.x
    let y = sensor.y + held.y
    for (const aside of sways.values()) {
      x += aside.x
      y += aside.y
    }
    return { x: clamp(x), y: clamp(y) }
  }

  function publish() {
    const now = lean()
    if (now.x === last.x && now.y === last.y) return
    last = now
    for (const listener of listeners) listener(now)
  }

  /**
   * A sway inside a timeline that was killed (the child went home in the middle of it) is never told:
   * it would hold the camera aside for good. So while any sway is in flight, every tick of GSAP drops
   * the ones that are no longer played.
   */
  function prune() {
    for (const timeline of sways.keys()) if (!attached(timeline)) sways.delete(timeline)
    if (sways.size === 0) gsap.ticker.remove(prune)
    publish()
  }

  const visible = () => win?.document.visibilityState !== 'hidden'
  const lessMotion = () => win?.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
  /** How many quarter turns the screen is turned on the device. */
  function turned() {
    const angle = win?.screen?.orientation?.angle ?? win?.orientation ?? 0
    return ((Math.round(angle / 90) % 4) + 4) % 4
  }

  function wake() {
    if (frameId === undefined && win) frameId = win.requestAnimationFrame(frame)
  }

  function sleep() {
    if (frameId !== undefined) win?.cancelAnimationFrame(frameId)
    frameId = frameTime = undefined
  }

  /**
   * One step of the picture towards where the device has it. Runs only while there is somewhere to go:
   * once the picture has arrived the frames stop, and the next real move of the device starts them again.
   * @param {number} time
   */
  function frame(time) {
    // Both steps below are right for any gap, so a frame that comes late simply catches up.
    const seconds = frameTime === undefined ? 1 / 60 : (time - frameTime) / 1000
    frameId = undefined
    frameTime = time

    let x = 0
    let y = 0
    if (up && level) {
      // "Rest" slowly follows the way the device is really held, so that any way of holding it becomes
      // level after a while, and a device put down on a table brings the picture back to the middle.
      const drift = 1 - Math.exp(-seconds / SETTLE)
      for (let axis = 0; axis < 3; axis++) level[axis] += (up[axis] - level[axis]) * drift
      // Turned right over in one go, "rest" could pass through nothing on its way there.
      const length = Math.hypot(level[0], level[1], level[2]) || 1
      for (let axis = 0; axis < 3; axis++) level[axis] /= length
      // The right edge of the screen is lower than at rest by this much (a sine)...
      x = clamp((level[0] - up[0]) / FULL)
      // ...and the screen has turned around its own left-to-right line by this much (a sine as well).
      y = clamp((level[1] * up[2] - level[2] * up[1]) / FULL)
    }

    const pull = 1 - Math.exp(-seconds / FOLLOW)
    sensor.x += (x - sensor.x) * pull
    sensor.y += (y - sensor.y) * pull

    const arrived = Math.max(Math.abs(x), Math.abs(y), Math.abs(sensor.x), Math.abs(sensor.y)) < ARRIVED
    if (arrived) {
      // The last step is too small to see: land exactly, and call this way of holding rest.
      sensor.x = sensor.y = 0
      if (up) level = [up[0], up[1], up[2]]
      frameTime = undefined
    } else {
      frameId = /** @type {TiltWindow} */ (win).requestAnimationFrame(frame)
    }
    publish()
  }

  /** @param {{ beta: number | null, gamma: number | null }} event */
  function onReading({ beta, gamma }) {
    if (typeof beta !== 'number' || typeof gamma !== 'number' || !Number.isFinite(beta + gamma)) {
      absent = true
      return
    }
    absent = false
    // A reading that arrives is permission enough, whoever gave it and whenever.
    granted = true
    if (!enabled()) return sync()
    // A sensor repeats itself sixty times a second. While the picture rests, that must cost nothing.
    if (frameId === undefined && Math.abs(beta - calmBeta) < NUDGE && Math.abs(gamma - calmGamma) < NUDGE) return

    const now = turned()
    // The browser has turned the picture: what was its right edge is now its top. Start from rest.
    if (now !== quarter) level = undefined
    quarter = now
    up = upOf(beta, gamma, quarter)
    level ??= [up[0], up[1], up[2]]
    calmBeta = beta
    calmGamma = gamma
    wake()
  }

  /**
   * Listen to the sensor exactly while it is of use: somebody listens to the tilt, the page is on
   * screen and the parent's switch is on. Called whenever one of these may have changed.
   */
  function sync() {
    const wanted =
      !still && Orientation !== undefined && listeners.size > 0 && visible() && !lessMotion() && enabled()
    if (wanted !== reading) {
      reading = wanted
      if (wanted) win?.addEventListener('deviceorientation', onReading)
      else {
        win?.removeEventListener('deviceorientation', onReading)
        // Whenever it is read again the device may be held in quite another way.
        up = level = undefined
        calmBeta = calmGamma = NaN
      }
    }
    if (reading) return
    if (listeners.size > 0 && visible()) {
      // Somebody is looking: the picture glides back to where the camera alone has it.
      if (sensor.x !== 0 || sensor.y !== 0) wake()
    } else {
      sleep()
      sensor.x = sensor.y = 0
      publish()
    }
  }

  /** @returns {TiltStatus} */
  function status() {
    // The parent corner asks right after its switch was flipped: the moment to act on it.
    sync()
    if (!enabled()) return 'off'
    if (!Orientation || absent || lessMotion()) return 'unsupported'
    if (Orientation.requestPermission && !granted) return 'needs-permission'
    return 'on'
  }

  return {
    status,

    // Not an `async` function with an `await` before the question: iOS answers only a question that
    // is asked while the tap is still being handled.
    request() {
      if (granted || !Orientation?.requestPermission) return Promise.resolve(status() === 'on')
      /** @type {Promise<string>} */
      let answer
      try {
        answer = Promise.resolve(Orientation.requestPermission())
      } catch {
        return Promise.resolve(false)
      }
      return answer.then(
        (word) => {
          granted = word === 'granted'
          if (granted && reading) {
            // It is not known whether a listener added before the yes is served: add it anew.
            win?.removeEventListener('deviceorientation', onReading)
            win?.addEventListener('deviceorientation', onReading)
          }
          return status() === 'on'
        },
        () => false,
      )
    },

    subscribe(listener) {
      if (listeners.size === 0) win?.document.addEventListener('visibilitychange', sync)
      listeners.add(listener)
      listener(lean())
      sync()
      return () => {
        if (!listeners.delete(listener)) return
        if (listeners.size === 0) win?.document.removeEventListener('visibilitychange', sync)
        sync()
      }
    },

    sway({ x = 0, y = 0, duration = 0.9 }) {
      const timeline = gsap.timeline()
      // The parent's switch means a picture that stands still, whoever would move it.
      if (still || lessMotion() || !enabled()) return timeline
      const aside = { x: 0, y: 0 }
      // On the tweens and not on the timeline: whoever plays the timeline may give it callbacks of its own.
      const onUpdate = () => {
        if (aside.x === 0 && aside.y === 0) sways.delete(timeline)
        else {
          if (sways.size === 0) gsap.ticker.add(prune)
          sways.set(timeline, aside)
        }
        publish()
      }
      return timeline
        .to(aside, { x, y, duration: duration * 0.4, ease: 'sine.out', onUpdate })
        .to(aside, { x: 0, y: 0, duration: duration * 0.6, ease: 'sine.inOut', onUpdate })
    },

    set(x, y) {
      held.x = x
      held.y = y
      publish()
    },
  }
}
