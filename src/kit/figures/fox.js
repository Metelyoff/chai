import art from '~icons/fluent-emoji-flat/fox'

/**
 * A fox's face: a tuft of fur on each cheek, two tall pointed ears, a pointed chin. The lines of the
 * chin cut the round muzzle of the picture short: a round chin makes it a cat.
 * @type {import('../types.js').Figure}
 */
export default {
  id: 'fox',
  group: 'forest',
  names: { uk: 'Лисиця!', en: 'A fox!', cs: 'Liška!' },
  closed: true,
  art,
  points: [
    [6.5, 62],
    [18, 48],
    [17.5, 30],
    [32, 6],
    [48.5, 26],
    [66, 6],
    [80, 30],
    [79.5, 48],
    [91, 62],
    [70, 78],
    [49, 94],
    [28, 78],
  ],
}
