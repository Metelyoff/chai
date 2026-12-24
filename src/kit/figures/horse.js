import art from '~icons/fluent-emoji-flat/horse-face'

/**
 * A horse's head looking to the left, like the knight in chess: nose, forelock, ear, mane, neck, jaw.
 * @type {import('../types.js').Figure}
 */
export default {
  id: 'horse',
  group: 'home',
  names: { uk: 'Кінь!', en: 'A horse!', cs: 'Kůň!' },
  closed: true,
  art,
  points: [
    [8, 64.5],
    [30.5, 39.5],
    [21, 30.5],
    [31, 29],
    [39, 20.5],
    [41.5, 11],
    [50, 16.5],
    [66.5, 21],
    [82, 33.5],
    [93, 49.5],
    [93, 70],
    [92.5, 91.5],
    [61.5, 93],
    [34, 93.5],
    [46.5, 67],
    [29.5, 70.5],
    [13.5, 73.5],
  ],
}
