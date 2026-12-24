import art from '~icons/fluent-emoji-flat/turtle'

/**
 * A turtle walking to the left: head, the dome of the shell, hind leg, belly, front leg. The nape is
 * cut a little deeper than in the picture and the feet are a little narrower, so that the head stays
 * a head and the legs stay legs. The small tail is left out: beside the head it read as a second head.
 * @type {import('../types.js').Figure}
 */
export default {
  id: 'turtle',
  group: 'sea',
  names: { uk: 'Черепаха!', en: 'A turtle!', cs: 'Želva!' },
  closed: true,
  art,
  points: [
    [6, 76],
    [7.5, 64],
    [18, 66.5],
    [27, 49],
    [43, 41.5],
    [60, 41.5],
    [76, 49],
    [87, 83],
    [84, 95.5],
    [68, 95.5],
    [62, 84],
    [41, 84],
    [35, 95.5],
    [19, 95.5],
    [16, 84],
  ],
}
