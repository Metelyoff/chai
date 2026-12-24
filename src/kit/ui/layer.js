import { h } from '../../engine/dom.js'

/**
 * @typedef {object} LayerOptions
 * @property {number} depth how far it shifts as the device leans: `0.1` far away, `1` up close, more
 *   than 1 in front of everything
 * @property {boolean} [ground] it is the ground or stands on the ground's line: it slides sideways
 *   and hardly up or down (`depth--ground`). Everything that shares a ground line needs it
 */

/**
 * A layer of a scene's picture: a box as large as the scene that shifts with the lean (the class
 * `depth`, see base.css) and carries whatever stands at that distance. Give it the pieces a scene
 * would otherwise append to itself; their own styles keep working, because the box is exactly the
 * scene's size (`.layer` in stage.css).
 *
 * The timelines animate the pieces, never the layer: GSAP would switch its shift off. What moves
 * from one place to another belongs in the layer of those places, or it misses as the picture leans.
 * A row that counts progress stays out of every layer: it must stand still.
 *
 * @param {string} name becomes the class `layer--<name>`
 * @param {number | LayerOptions} options the depth, or the depth and more
 * @param {...(Node | null | undefined | false)} children
 * @returns {HTMLElement}
 */
export function layer(name, options, ...children) {
  const { depth, ground = false } = typeof options === 'number' ? { depth: options } : options
  return h(
    'div',
    { class: `layer layer--${name} depth${ground ? ' depth--ground' : ''}`, style: { '--depth': depth } },
    ...children,
  )
}
