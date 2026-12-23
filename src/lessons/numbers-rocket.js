import { defineLesson } from '../kit/define-lesson.js'

/**
 * Tap the numbers in order to fuel a rocket, then count down to launch it.
 * Trains the order of the numbers 1-10, forwards and backwards.
 */
export default defineLesson({
  id: 'numbers-rocket',
  topic: 'numbers',
  order: 2,
  title: { uk: 'Ракета на старт', en: 'Rocket launch', cs: 'Raketa na start' },
  mechanic: 'sequence',
  theme: 'space',
  content: 'numbers',
  levels: [
    // Short rows first: the two halves of ten, then the first countdown.
    {
      rounds: [
        { type: 'order', from: 1, to: 5 },
        { type: 'order', from: 6, to: 10 },
        { type: 'order', from: 5, to: 1 },
      ],
    },
    // The whole row both ways, and a new game: which number is missing?
    {
      rounds: [
        { type: 'order', from: 1, to: 10 },
        { type: 'order', from: 10, to: 1 },
        { type: 'missing', from: 1, to: 10, count: 3 },
      ],
    },
  ],
})
