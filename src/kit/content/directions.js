/**
 * Left and right. `turn` is the way a control goes for each: a wheel, a lever.
 * In Czech "vlevo" and "vpravo", because "doprava" also means "traffic".
 * @type {import('../types.js').Content}
 */
export default {
  id: 'directions',
  ordered: false,
  countable: false,
  confusables: [['left', 'right']],
  items: [
    { id: 'left', turn: -1, glyph: '←', names: { uk: 'ліворуч', en: 'left', cs: 'vlevo' } },
    { id: 'right', turn: 1, glyph: '→', names: { uk: 'праворуч', en: 'right', cs: 'vpravo' } },
  ],
}
