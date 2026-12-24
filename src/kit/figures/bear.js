import art from '~icons/fluent-emoji-flat/bear'

/**
 * A bear's face: a wide head with a round ear on each corner and a flat chin. An ear takes four
 * points, so that it is round and not a cat's; the dips beside the ears are a little deeper than in
 * the picture, where the ears barely stand out of the head. The top of the head is one straight
 * line: with a point for the crown between the ears the lines were taken for a badge.
 * @type {import('../types.js').Figure}
 */
export default {
  id: 'bear',
  group: 'forest',
  names: { uk: 'Ведмідь!', en: 'A bear!', cs: 'Medvěd!' },
  closed: true,
  art,
  points: [
    [6.5, 62],
    [15.5, 41],
    [8.5, 29],
    [14.5, 17.5],
    [28, 15],
    [37.5, 25],
    [62.5, 25],
    [72, 15],
    [85.5, 17.5],
    [91.5, 29],
    [84.5, 41],
    [93.5, 62],
    [72, 90.5],
    [28, 90.5],
  ],
}
