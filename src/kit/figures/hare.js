import art from '~icons/fluent-emoji-flat/rabbit-face'

/**
 * A hare's face: two long ears standing side by side, each narrowing to its tip, over a round head.
 * The head takes six points: with fewer its sides run straight down from the ears, and the lines
 * are a dress on straps.
 * @type {import('../types.js').Figure}
 */
export default {
  id: 'hare',
  group: 'forest',
  names: { uk: 'Заєць!', en: 'A hare!', cs: 'Zajíc!' },
  closed: true,
  art,
  points: [
    [13.5, 74.5],
    [16.5, 53],
    [29.5, 35.5],
    [27, 17],
    [37, 6],
    [44, 31],
    [56, 31],
    [63, 6],
    [73, 17],
    [70.5, 35.5],
    [83.5, 53],
    [86.5, 74.5],
    [67, 92],
    [33, 92],
  ],
}
