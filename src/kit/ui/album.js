import { h } from '../../engine/dom.js'
import { gsap } from '../anim.js'
import { fitArt } from '../figure-picture.js'

/** @typedef {import('../types.js').Figure} Figure */
/** @typedef {import('../../engine/scope.js').Scope} Scope */

/** The album comes and goes in this long, in seconds. */
const FADE = 0.35
/** A figure that was just found lands in its place in this long. */
const LAND = 0.5

/**
 * The grid that gives `count` pictures the biggest square each in a box.
 * @param {number} count
 * @param {{ width: number, height: number }} box
 * @returns {{ cols: number, rows: number, side: number }} `side` is the square, in whole px
 */
export function gridFor(count, box) {
  if (count <= 0) return { cols: 1, rows: 1, side: 0 }
  let best = { cols: 1, rows: count, side: 0 }
  for (let cols = 1; cols <= count; cols++) {
    const rows = Math.ceil(count / cols)
    const side = Math.max(0, Math.floor(Math.min(box.width / cols, box.height / rows)))
    if (side > best.side) best = { cols, rows, side }
  }
  return best
}

/**
 * A figure as a small mark: its picture with the rays and stars over it once it was found, and
 * only its stars, waiting to be joined, before that. The colours come from the stylesheet.
 * @param {Figure} figure
 * @param {boolean} found
 * @returns {string} SVG markup
 */
export function figureMark(figure, found) {
  const stars = figure.points.map(([x, y]) => `<circle class="album__star" cx="${x}" cy="${y}" r="2.6"/>`).join('')
  const open = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-6 -6 112 112">'
  if (!found) return `${open}${stars}</svg>`
  const way = figure.points.map(([x, y], index) => `${index === 0 ? 'M' : 'L'}${x} ${y}`).join(' ')
  return `${open}${fitArt(figure.art)}<path class="album__rays" d="${way}${figure.closed ? ' Z' : ''}"/>${stars}</svg>`
}

/**
 * An album: every figure of a collection as a small mark, in a grid that fills the element it is
 * put into. The found ones are pictures, the others faint stars. Nothing in it can be tapped, and a
 * screen reader does not see it. It leans with the device, a little behind what lies over it.
 * Until it is shown, and again once it has made way, it is out of the picture altogether (`hidden`):
 * its many small drawings must not be part of what the browser works out anew as the scene leans.
 *
 * @param {Figure[]} list the figures it shows, in this order
 * @param {Record<string, number>} found how many times each was found (`progress.collection`)
 * @param {{ scope: Scope }} deps
 */
export function createAlbum(list, found, { scope }) {
  /** @type {Map<string, { figure: Figure, cell: HTMLElement, mark: HTMLElement }>} */
  const entries = new Map()
  for (const figure of list) {
    const has = (found[figure.id] ?? 0) > 0
    const mark = h('span', { class: 'album__mark', html: figureMark(figure, has) })
    const cell = h('span', { class: 'album__cell', data: { figure: figure.id, found: has ? '' : undefined } }, mark)
    entries.set(figure.id, { figure, cell, mark })
  }
  // The element leans with the device (`depth`), so the tweens go to the sheet inside it.
  const sheet = h('div', { class: 'album__sheet' }, ...[...entries.values()].map((entry) => entry.cell))
  const element = h('div', { class: 'album depth', attrs: { 'aria-hidden': 'true' }, style: { '--depth': 0.5 } }, sheet)
  element.hidden = true

  function fit() {
    const { cols, side } = gridFor(list.length, { width: element.clientWidth, height: element.clientHeight })
    sheet.style.setProperty('--cols', String(cols))
    sheet.style.setProperty('--side', `${side}px`)
  }
  const watcher = new ResizeObserver(fit)
  watcher.observe(element)
  scope.add(() => watcher.disconnect())

  return {
    element,

    /** The album comes into sight. @returns {gsap.core.Timeline} */
    show() {
      element.dataset.shown = ''
      element.hidden = false
      return gsap.timeline().to(sheet, { opacity: 1, duration: FADE, ease: 'power1.out', overwrite: true })
    },

    /** It makes way for what is played over it. @returns {gsap.core.Timeline} */
    hide() {
      delete element.dataset.shown
      return gsap
        .timeline()
        .to(sheet, { opacity: 0, duration: FADE, ease: 'power1.in', overwrite: true })
        .call(() => {
          // Shown again in the meantime: then it stays.
          if (!('shown' in element.dataset)) element.hidden = true
        })
    },

    /**
     * Figures were found just now: the album comes into sight and each of them lands in its place,
     * one after the other. A figure the album does not show is skipped.
     * @param {string[]} ids
     * @param {() => void} [onLand] called as each one lands, for a sound
     * @returns {gsap.core.Timeline}
     */
    find(ids, onLand) {
      const timeline = this.show()
      let at = FADE * 0.6
      for (const id of ids) {
        const entry = entries.get(id)
        if (!entry) continue
        entry.mark.innerHTML = figureMark(entry.figure, true)
        entry.cell.dataset.found = ''
        entry.cell.dataset.new = ''
        timeline.fromTo(
          entry.mark,
          { scale: 2.2, opacity: 0 },
          { scale: 1, opacity: 1, duration: LAND, ease: 'back.out(1.6)', immediateRender: true },
          at,
        )
        if (onLand) timeline.call(onLand, undefined, at + LAND * 0.5)
        at += LAND * 0.7
      }
      return timeline
    },
  }
}
