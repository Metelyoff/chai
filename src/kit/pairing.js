/**
 * Can this mechanic teach this content set?
 *
 * The mechanic decides first (`supports`). A long content set (`long`: more items than a child knows
 * yet, twenty numbers and later a hundred) is then given only to a mechanic made for one (`long`):
 * the others would lay all of it out as tiles, and every sentence they say would need a recording
 * for every item.
 *
 * @param {import('./types.js').Mechanic} mechanic
 * @param {import('./types.js').Content} content
 */
export function canTeach(mechanic, content) {
  return mechanic.supports(content) && (!content.long || mechanic.long === true)
}
