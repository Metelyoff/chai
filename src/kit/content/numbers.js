/**
 * The numbers 0–10.
 * Names are in the dictionary form; phrases are written so that no other form is ever needed.
 * @type {import('../types.js').Content}
 */
export default {
  id: 'numbers',
  ordered: true,
  countable: true,
  // Pairs a five-year-old mixes up: mirror images and similar strokes.
  confusables: [
    [6, 9],
    [2, 5],
    [1, 7],
    [3, 8],
  ],
  items: [
    { id: 0, value: 0, glyph: '0', names: { uk: 'нуль', en: 'zero', cs: 'nula' } },
    { id: 1, value: 1, glyph: '1', names: { uk: 'один', en: 'one', cs: 'jedna' } },
    { id: 2, value: 2, glyph: '2', names: { uk: 'два', en: 'two', cs: 'dva' } },
    { id: 3, value: 3, glyph: '3', names: { uk: 'три', en: 'three', cs: 'tři' } },
    { id: 4, value: 4, glyph: '4', names: { uk: 'чотири', en: 'four', cs: 'čtyři' } },
    { id: 5, value: 5, glyph: '5', names: { uk: "п'ять", en: 'five', cs: 'pět' } },
    { id: 6, value: 6, glyph: '6', names: { uk: 'шість', en: 'six', cs: 'šest' } },
    { id: 7, value: 7, glyph: '7', names: { uk: 'сім', en: 'seven', cs: 'sedm' } },
    { id: 8, value: 8, glyph: '8', names: { uk: 'вісім', en: 'eight', cs: 'osm' } },
    { id: 9, value: 9, glyph: '9', names: { uk: "дев'ять", en: 'nine', cs: 'devět' } },
    { id: 10, value: 10, glyph: '10', names: { uk: 'десять', en: 'ten', cs: 'deset' } },
  ],
}
