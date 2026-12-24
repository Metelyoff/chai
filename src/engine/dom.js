/**
 * @typedef {object} Props
 * @property {string} [class]
 * @property {string} [text]
 * @property {string} [html] trusted markup only (our own SVG strings)
 * @property {Record<string, string | number | boolean | undefined>} [attrs]
 * @property {Record<string, string | number | undefined>} [data]
 * @property {Record<string, string | number>} [style] custom properties and inline styles
 */

/**
 * Build an element.
 * @template {keyof HTMLElementTagNameMap} K
 * @param {K} tag
 * @param {Props} [props]
 * @param {(Node | string | null | undefined | false)[]} children
 * @returns {HTMLElementTagNameMap[K]}
 */
export function h(tag, props = {}, ...children) {
  const node = document.createElement(tag)
  if (props.class) node.className = props.class
  if (props.text !== undefined) node.textContent = props.text
  if (props.html !== undefined) node.innerHTML = props.html
  for (const [name, value] of Object.entries(props.attrs ?? {})) {
    if (value === undefined || value === false) continue
    node.setAttribute(name, value === true ? '' : String(value))
  }
  for (const [name, value] of Object.entries(props.data ?? {})) {
    if (value !== undefined) node.dataset[name] = String(value)
  }
  for (const [name, value] of Object.entries(props.style ?? {})) {
    node.style.setProperty(name, String(value))
  }
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue
    node.append(child)
  }
  return node
}

/**
 * A picture: one of our SVG strings inside a box that CSS sizes.
 * @param {string} svg
 * @param {string} [className]
 */
export function icon(svg, className = '') {
  return h('span', { class: `icon ${className}`.trim(), html: svg, attrs: { 'aria-hidden': 'true' } })
}

/** How far outside the button a finger may lift and still count, in px. Small hands slide. */
const SLOP = 24
/** A press older than this is taken for a lost `pointerup` and no longer blocks new presses. */
const STALE_MS = 3000

/** The one press in progress, app-wide, and how to let its button go. @type {{ at: number, release: () => void } | null} */
let active = null

/**
 * Tap handling made for small children.
 *
 * - The press shows at once (`data-pressed`), the action runs on release: feedback first, commit after.
 * - Only one button can be pressed at a time, so mashing with both hands does one thing.
 * - A palm or a thumb resting on the background does not block the button under the other finger,
 *   which the browser's own `click` would.
 * - Lifting the finger a little outside the button still counts.
 *
 * The button also gets a `tapped` event of its own just before the action runs, for a control that
 * moves along with its buttons: a second `onTap` on the same button would never be pressed.
 *
 * @param {HTMLElement} element
 * @param {(event: Event) => void} handler
 * @returns {() => void} stop listening
 */
export function onTap(element, handler) {
  /** The pointer that pressed this button. Another button's press is not ours to end. @type {number | undefined} */
  let pressedBy

  /** @param {PointerEvent} event */
  function down(event) {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    const now = Date.now()
    if (active) {
      if (now - active.at < STALE_MS) return
      // Its `pointerup` never came (a thumb left lying there): let that button go first,
      // or its listener would take the release of this press for its own.
      active.release()
    }
    pressedBy = event.pointerId
    active = { at: now, release }
    element.dataset.pressed = ''
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
  }

  /** @param {PointerEvent} event */
  function up(event) {
    if (event.pointerId !== pressedBy) return
    release()
    if (event.type !== 'pointerup') return
    const box = element.getBoundingClientRect()
    const inside =
      event.clientX >= box.left - SLOP &&
      event.clientX <= box.right + SLOP &&
      event.clientY >= box.top - SLOP &&
      event.clientY <= box.bottom + SLOP
    if (inside) run(event)
  }

  /** @param {Event} event */
  function run(event) {
    element.dispatchEvent(new Event('tapped'))
    handler(event)
  }

  function release() {
    if (active?.release === release) active = null
    pressedBy = undefined
    delete element.dataset.pressed
    window.removeEventListener('pointerup', up)
    window.removeEventListener('pointercancel', up)
  }

  /** Keyboards and switch devices send a click with no pointer behind it. @param {MouseEvent} event */
  function click(event) {
    if (event.detail === 0) run(event)
  }

  element.addEventListener('pointerdown', down)
  element.addEventListener('click', click)
  return () => {
    if (pressedBy !== undefined) release()
    element.removeEventListener('pointerdown', down)
    element.removeEventListener('click', click)
  }
}

/**
 * Let go of the button that is pressed now, if any, without running its action: the finger on it
 * turned out to be dragging something.
 */
export function cancelPress() {
  active?.release()
}

/**
 * Run `handler` after the button was held for `ms`. For the parent corner: a child taps, an adult holds.
 * `--hold` on the element goes from 0 to 1 while holding, so CSS can draw a filling ring.
 *
 * @param {HTMLElement} element
 * @param {number} ms
 * @param {() => void} handler
 * @returns {() => void} stop listening
 */
export function onHold(element, ms, handler) {
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let timer

  function start() {
    cancel()
    element.dataset.holding = ''
    timer = setTimeout(() => {
      cancel()
      handler()
    }, ms)
  }
  function cancel() {
    clearTimeout(timer)
    timer = undefined
    delete element.dataset.holding
  }

  /** @param {KeyboardEvent} event */
  const key = (event) => {
    if (event.key === 'Enter' && !event.repeat) handler()
  }
  element.addEventListener('pointerdown', start)
  element.addEventListener('pointerup', cancel)
  element.addEventListener('pointerleave', cancel)
  element.addEventListener('pointercancel', cancel)
  element.addEventListener('keydown', key)
  return () => {
    cancel()
    element.removeEventListener('pointerdown', start)
    element.removeEventListener('pointerup', cancel)
    element.removeEventListener('pointerleave', cancel)
    element.removeEventListener('pointercancel', cancel)
    element.removeEventListener('keydown', key)
  }
}

/**
 * Switch off the browser gestures a child triggers by accident:
 * pinch and double-tap zoom, the long-press menu, text selection, image dragging.
 */
export function installGuards() {
  /** @param {Event} event */
  const block = (event) => event.preventDefault()
  for (const type of ['contextmenu', 'gesturestart', 'gesturechange', 'dblclick', 'selectstart', 'dragstart']) {
    document.addEventListener(type, block, { passive: false })
  }
  document.addEventListener(
    'touchmove',
    (event) => {
      if (event.touches.length > 1) event.preventDefault()
    },
    { passive: false },
  )
  // A press must not survive the app going to the background: its `pointerup` may never arrive.
  document.addEventListener('visibilitychange', () => active?.release())
}
