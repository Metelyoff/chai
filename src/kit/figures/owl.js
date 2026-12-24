import art from '~icons/fluent-emoji-flat/owl'

/**
 * An owl seen from the front: two ear tufts with the brow between them, a waist under the head, a
 * round body that narrows to the feet. The brow and the waist are drawn a little deeper than the
 * picture has them, or the lines would be a shield; deeper still, and they are a vest.
 * @type {import('../types.js').Figure}
 */
export default {
  id: 'owl',
  group: 'forest',
  names: { uk: 'Сова!', en: 'An owl!', cs: 'Sova!' },
  closed: true,
  art,
  points: [
    [15, 6],
    [50, 18],
    [85, 6],
    [78.5, 38],
    [85, 61],
    [66.5, 93.5],
    [33.5, 93.5],
    [15, 61],
    [21.5, 38],
  ],
}
