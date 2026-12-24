import art from '~icons/fluent-emoji-flat/dragon-face'

/**
 * A dragon's head looking to the left: the open jaws, the long whisker that curls back over the
 * nose, an ear, a horn, the mane in two lobes, the beard.
 * The head, not the whole coiled dragon of the same set: twenty points cannot show a coiled body
 * and a horned head at once, and the lines of the whole one were taken for a squirrel.
 * @type {import('../types.js').Figure}
 */
export default {
  id: 'dragon',
  group: 'tale',
  names: { uk: 'Дракон!', en: 'A dragon!', cs: 'Drak!' },
  closed: true,
  art,
  points: [
    [7.5, 57],
    [7, 38],
    [10.5, 19.5],
    [40.5, 9.5],
    [19, 25.5],
    [22.5, 37.5],
    [33.5, 37],
    [50.5, 19.5],
    [57.5, 28],
    [86.5, 15.5],
    [86.5, 29],
    [94.5, 43.5],
    [83.5, 60],
    [94.5, 75],
    [85, 92],
    [27, 92],
    [44.5, 76],
    [14, 69.5],
    [36.5, 63.5],
  ],
}
