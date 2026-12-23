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
    {
      note: { uk: "До п'яти бананів", en: 'Up to five bananas', cs: 'Nejvýš pět banánů' },
      min: 1,
      max: 5,
      distractors: 'any',
    },
    // Up to ten, and the wrong answers are the neighbours and the look-alikes.
    {
      note: {
        uk: 'До десяти бананів; серед відповідей — сусідні й схожі числа',
        en: 'Up to ten bananas; the wrong answers are neighbours and look-alikes',
        cs: 'Nejvýš deset banánů; mezi odpověďmi jsou sousední a podobná čísla',
      },
      min: 1,
      max: 10,
      distractors: 'near',
    },
  ],
})
