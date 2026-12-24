import art from '~icons/fluent-emoji-flat/hedgehog'

/**
 * A hedgehog walking to the left: nose, brow, three spikes along the back, feet. The dips between
 * the spikes lie inside the picture: without them the back is a hill, not spikes. The ground under
 * it stays flat: with a bend for the belly the lines were taken for a crown.
 * @type {import('../types.js').Figure}
 */
export default {
  id: 'hedgehog',
  group: 'forest',
  names: { uk: 'Їжак!', en: 'A hedgehog!', cs: 'Ježek!' },
  closed: true,
  art,
  points: [
    [7, 70],
    [19.5, 49.5],
    [39, 33],
    [52.5, 47],
    [66, 25.5],
    [76.5, 45.5],
    [90, 34],
    [87, 60],
    [88, 93],
    [28, 93],
  ],
}
