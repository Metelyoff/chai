import art from '~icons/fluent-emoji-flat/crab'

/**
 * A crab seen from the front: two fat claws held up on narrow wrists, their tips turned to each other,
 * over a wide shell. Ten points leave none for the legs, so the last line runs under the shell from
 * the tip of one side leg to the tip of the other.
 * @type {import('../types.js').Figure}
 */
export default {
  id: 'crab',
  group: 'sea',
  names: { uk: 'Краб!', en: 'A crab!', cs: 'Krab!' },
  closed: true,
  art,
  points: [
    [7, 68.5],
    [23.5, 46],
    [19, 25],
    [40.5, 15.5],
    [33, 43.5],
    [67, 43.5],
    [59.5, 15.5],
    [81, 25],
    [76.5, 46],
    [93, 68.5],
  ],
}
