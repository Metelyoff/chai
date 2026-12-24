/**
 * The lean is written in steps of a hundredth. Every write makes the browser work out the style of
 * the layers again, so a step is as coarse as the eye allows: the nearest layer (`--depth: 1`)
 * moves 3vmin for a full lean, which makes one step a third of a pixel on the largest tablet.
 */
const STEPS = 100
/**
 * How far towards the next step the lean has to go before that step is written: three quarters of
 * the way, not half. A hand that trembles just across the middle between two steps would otherwise
 * flip the value, and cost a write, on every frame.
 */
const REACH = 0.75

/**
 * One of the two properties: takes the lean as it comes, writes it only when it has moved on.
 * A lean that stops on a step (the middle, an edge, where `?tilt=` holds it) is always written exactly.
 * @param {(value: string) => void} write
 * @returns {(value: number) => void}
 */
function stepped(write) {
  /** @type {number | undefined} */
  let written
  return (value) => {
    if (written !== undefined && Math.abs(value - written) * STEPS < REACH) return
    // `+ 0` turns the −0 that a tiny negative lean rounds to into a plain 0.
    written = Math.round(value * STEPS) / STEPS + 0
    write(written.toFixed(3))
  }
}

/** The classes of the elements that are told the lean. */
const ASKING = ['depth', 'leans']

/**
 * Tell when something is added anywhere inside an element.
 * @param {HTMLElement} element
 * @param {() => void} changed
 * @returns {() => void} stop telling
 */
function watchChildren(element, changed) {
  if (typeof MutationObserver === 'undefined') return () => {}
  const observer = new MutationObserver(changed)
  observer.observe(element, { childList: true, subtree: true })
  return () => observer.disconnect()
}

/**
 * Let a screen lean with the device: every element inside it with the class `depth` or `leans` gets
 * `--lean-x` and `--lean-y`, each from −1 to 1. A `depth` layer shifts by itself (see base.css):
 * `--depth: 0.2` moves a little, `1` a whole `--lean-range`, a negative number the other way.
 * A `leans` element only knows the numbers and does with them what it likes (a glint that slides).
 *
 * The numbers go on those elements and not on the screen, and they are not handed down (base.css
 * registers them so): a property on the screen would make the browser work out the style of
 * everything in it on every frame of a lean, which an old tablet cannot afford. A property is
 * written only when its value changed, a still device writes nothing, and an element that comes
 * later gets the lean the picture has.
 *
 * @param {HTMLElement} element the stage, or any screen that wants depth
 * @param {object} deps
 * @param {Pick<import('./types.js').Services, 'tilt'>} deps.ctx
 * @param {import('../engine/scope.js').Scope} deps.scope leaving the screen stops the listening
 * @param {typeof watchChildren} [deps.watch] how to hear of new elements; the page's own way by default
 */
export function attachLean(element, { ctx, scope, watch = watchChildren }) {
  // Live lists: they follow what is added to the screen and taken from it.
  const lists = ASKING.map((name) => element.getElementsByClassName(name))
  /** What the picture has now. @type {Record<string, string>} */
  const now = {}

  /** @param {string} name @param {string} value */
  function put(name, value) {
    now[name] = value
    for (const list of lists) {
      for (const layer of list) /** @type {HTMLElement} */ (layer).style.setProperty(name, value)
    }
  }
  /** An element that came later, or one that missed a write, catches up; the others are left alone. */
  function catchUp() {
    for (const list of lists) {
      for (const layer of list) {
        const { style } = /** @type {HTMLElement} */ (layer)
        for (const name in now) if (style.getPropertyValue(name) !== now[name]) style.setProperty(name, now[name])
      }
    }
  }

  const x = stepped((value) => put('--lean-x', value))
  const y = stepped((value) => put('--lean-y', value))
  scope.add(
    ctx.tilt.subscribe((lean) => {
      x(lean.x)
      y(lean.y)
    }),
  )
  scope.add(watch(element, catchUp))
}
