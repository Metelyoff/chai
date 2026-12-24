import art from '~icons/fluent-emoji-flat/sauropod'

/**
 * A long-necked dinosaur looking to the left: small blunt head, neck, flat back, thick tail turned
 * up, two legs. It starts under the chin, so that the long front of the neck is the line that
 * closes the figure: a frame on a small phone never has to hold a line that long.
 * The belly line runs over the two far legs of the picture: two clear legs read better than four.
 * @type {import('../types.js').Figure}
 */
export default {
  id: 'dinosaur',
  group: 'tale',
  names: { uk: 'Динозавр!', en: 'A dinosaur!', cs: 'Dinosaurus!' },
  closed: true,
  art,
  points: [
    [16.5, 20.5],
    [7.5, 16.5],
    [12.5, 7],
    [27, 7.5],
    [28, 43.5],
    [42.5, 44],
    [63, 44],
    [76.5, 50.5],
    [79.5, 25],
    [92.5, 42.5],
    [88.5, 60.5],
    [79.5, 70.5],
    [84.5, 93.5],
    [71.5, 93.5],
    [66.5, 75.5],
    [37, 76],
    [30.5, 93.5],
    [19.5, 93.5],
    [22.5, 77],
    [16, 65],
  ],
}
