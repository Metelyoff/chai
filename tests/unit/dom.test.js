import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cancelPress, onTap } from '../../src/engine/dom.js'

/** A button as `onTap` sees it, 100 × 100 in the corner of the screen. */
function button() {
  return /** @type {HTMLElement} */ (
    /** @type {unknown} */ (
      Object.assign(new EventTarget(), {
        dataset: {},
        getBoundingClientRect: () => ({ left: 0, top: 0, right: 100, bottom: 100 }),
      })
    )
  )
}

/** @param {string} type @param {number} [pointerId] */
const pointer = (type, pointerId = 1) =>
  Object.assign(new Event(type), { pointerId, pointerType: 'touch', clientX: 50, clientY: 50 })

beforeEach(() => {
  vi.stubGlobal('window', new EventTarget())
})
afterEach(() => {
  cancelPress()
  vi.unstubAllGlobals()
})

describe('cancelPress', () => {
  it('lets the pressed button go without running its action', () => {
    const element = button()
    const handler = vi.fn()
    onTap(element, handler)
    element.dispatchEvent(pointer('pointerdown'))
    expect(element.dataset.pressed).toBe('')

    cancelPress()
    expect(element.dataset.pressed).toBeUndefined()
    window.dispatchEvent(pointer('pointerup'))
    expect(handler).not.toHaveBeenCalled()
  })

  it('leaves the next press alone', () => {
    const element = button()
    const handler = vi.fn()
    onTap(element, handler)
    element.dispatchEvent(pointer('pointerdown'))
    cancelPress()

    element.dispatchEvent(pointer('pointerdown', 2))
    window.dispatchEvent(pointer('pointerup', 2))
    expect(handler).toHaveBeenCalledTimes(1)
  })

  it('does nothing when no button is pressed', () => {
    expect(() => cancelPress()).not.toThrow()
  })
})

describe('onTap', () => {
  it('tells the button itself that it was tapped, so a control around it can move along', () => {
    const element = button()
    const tapped = vi.fn()
    element.addEventListener('tapped', tapped)
    onTap(element, () => {})
    element.dispatchEvent(pointer('pointerdown'))
    expect(tapped).not.toHaveBeenCalled()
    window.dispatchEvent(pointer('pointerup'))
    expect(tapped).toHaveBeenCalledTimes(1)
  })
})
