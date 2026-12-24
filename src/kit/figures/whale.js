import art from '~icons/fluent-emoji-flat/whale'

/**
 * A whale looking to the left, its tail thrown up over its back: blunt head, back, the gap under the
 * tail, the two tips of the fluke with the notch between them, belly. The notch is cut a little deeper
 * than in the picture, so that the fluke stays a fork.
 * @type {import('../types.js').Figure}
 */
export default {
  id: 'whale',
  group: 'sea',
  names: { uk: 'Кит!', en: 'A whale!', cs: 'Velryba!' },
  closed: true,
  art,
  points: [
    [8, 42],
    [44, 31.5],
    [70.5, 59],
    [74, 35.5],
    [53.5, 28],
    [68, 21.5],
    [76, 5],
    [90.5, 53],
    [64, 94],
    [16, 82],
  ],
}
