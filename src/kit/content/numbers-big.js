import numbers from './numbers.js'

// The first ten are the items of `numbers` themselves, not copies: a name can never differ between
// the two sets, so it is recorded once.
const firstTen = numbers.items.filter((item) => item.value !== undefined && item.value >= 1 && item.value <= 10)

/**
 * The numbers 1–20: more than a board holds, and from eleven on new to a five-year-old, so the set is
 * `long`. Only a mechanic made for long sets gets it, and its names are recorded only in the
 * sentences such a mechanic says.
 * Names are in the dictionary form; phrases are written so that no other form is ever needed.
 * @type {import('../types.js').Content}
 */
export default {
  id: 'numbers-big',
  ordered: true,
  countable: true,
  long: true,
  confusables: [
    ...numbers.confusables.filter((group) => group.every((id) => firstTen.some((item) => item.id === id))),
    // The same look-alike digits, with a one in front.
    [16, 19],
    [12, 15],
    [11, 17],
    [13, 18],
    // These two sound alike in all three languages.
    [12, 20],
  ],
  items: [
    ...firstTen,
    { id: 11, value: 11, glyph: '11', names: { uk: 'одинадцять', en: 'eleven', cs: 'jedenáct' } },
    { id: 12, value: 12, glyph: '12', names: { uk: 'дванадцять', en: 'twelve', cs: 'dvanáct' } },
    { id: 13, value: 13, glyph: '13', names: { uk: 'тринадцять', en: 'thirteen', cs: 'třináct' } },
    { id: 14, value: 14, glyph: '14', names: { uk: 'чотирнадцять', en: 'fourteen', cs: 'čtrnáct' } },
    { id: 15, value: 15, glyph: '15', names: { uk: "п'ятнадцять", en: 'fifteen', cs: 'patnáct' } },
    { id: 16, value: 16, glyph: '16', names: { uk: 'шістнадцять', en: 'sixteen', cs: 'šestnáct' } },
    { id: 17, value: 17, glyph: '17', names: { uk: 'сімнадцять', en: 'seventeen', cs: 'sedmnáct' } },
    { id: 18, value: 18, glyph: '18', names: { uk: 'вісімнадцять', en: 'eighteen', cs: 'osmnáct' } },
    { id: 19, value: 19, glyph: '19', names: { uk: "дев'ятнадцять", en: 'nineteen', cs: 'devatenáct' } },
    { id: 20, value: 20, glyph: '20', names: { uk: 'двадцять', en: 'twenty', cs: 'dvacet' } },
  ],
}
