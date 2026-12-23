import { defineLesson } from '../kit/define-lesson.js'

/**
 * Count the bananas into the basket and tap how many there are; the monkey gets them.
 * Trains the link between a quantity and its numeral, 1-10.
 */
export default defineLesson({
  id: 'numbers-bananas',
  topic: 'numbers',
  order: 3,
  title: { uk: 'Банани для мавпочки', en: 'Bananas for the monkey', cs: 'Banány pro opičku' },
  mechanic: 'count',
  theme: 'jungle',
  content: 'numbers',
  levels: [
    // Up to five: a pile small enough to count without losing track.
    { min: 1, max: 5, distractors: 'any' },
    // Up to ten, and the wrong answers are the neighbours and the look-alikes.
    { min: 1, max: 10, distractors: 'near' },
  ],
})
