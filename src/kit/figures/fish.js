import art from '~icons/fluent-emoji-flat/fish'

/**
 * A fish swimming to the left: nose, back fin, tail, belly.
 * @type {import('../types.js').Figure}
 */
export default {
  id: 'fish',
  group: 'sea',
  names: { uk: 'Риба!', en: 'A fish!', cs: 'Ryba!' },
  closed: true,
  art,
  points: [
    [10, 59],
    [28, 36],
    [59, 18.5],
    [62.5, 37],
    [78, 50],
    [93, 36],
    [93, 84],
    [78, 71],
    [41, 87.5],
  ],
}
