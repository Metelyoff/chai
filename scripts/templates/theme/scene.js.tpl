import heroIcon from '~icons/fluent-emoji-flat/star-struck'
import { h, icon } from '../../../engine/dom.js'
import { layer } from '../../ui/layer.js'

/*
 * TODO: draw the world. Use icons from `~icons/fluent-emoji-flat/<name>` (flat, bright, no outlines)
 * and your own SVG in the same style. Never copy a character from an existing cartoon or game.
 *
 * Sizes inside the scene use container units (cqw, cqh, cqmin): the scene is a wide strip in
 * portrait and a tall panel in landscape, and it must look right in both.
 * Keep the top corners free: the home and speaker buttons sit there.
 *
 * The picture is made of layers, far to near (`layer`): they shift as the device is tilted. Put the
 * sky in a far one (0.1 to 0.3), something in a middle one, and the ground with all that stands on
 * it in a near one (`{ depth: 0.9, ground: true }`). The rows that count stay outside the layers.
 * The rules are in docs/kit-reference.md, "Depth"; add the scene to SCENES in tests/e2e/tilt.spec.js.
 */

/** The picture on the menu card. */
export const cover = `<div class="cover cover--__ID__"><span class="icon">${heroIcon}</span></div>`

/**
 * Fill a row with `count` marks: dim until lit. The style reads the count from `--n`: a stage may
 * have two steps or thirty, and the marks shrink until the row fits the scene.
 * @param {HTMLElement} row
 * @param {number} count
 */
export function setMarks(row, count) {
  row.style.setProperty('--n', String(count))
  row.replaceChildren(...Array.from({ length: count }, () => h('span', { class: 'mark' })))
}

/**
 * Draw the scene once. Returns the pieces the timelines move.
 * @param {HTMLElement} scene
 */
export function buildScene(scene) {
  const groups = h('div', { class: 'marks marks--groups' })
  const steps = h('div', { class: 'marks marks--steps' })
  const hero = h('div', { class: 'hero' }, icon(heroIcon))

  scene.classList.add('scene', 'scene--__ID__')
  scene.append(
    groups,
    // TODO: layer('sky', 0.15, ...), layer('middle', 0.4, ...)
    layer('ground', { depth: 0.9, ground: true }, hero),
    steps,
  )
  return { scene, groups, steps, hero }
}
