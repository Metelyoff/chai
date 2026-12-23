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
      note: {
        uk: 'Короткі ряди: 1–5, 6–10 і назад 5–1',
        en: 'Short rows: 1–5, 6–10, and back 5–1',
        cs: 'Krátké řady: 1–5, 6–10 a zpět 5–1',
      },
      rounds: [
        { type: 'order', from: 1, to: 5 },
        { type: 'order', from: 6, to: 10 },
        { type: 'order', from: 5, to: 1 },
      ],
    },
    // The whole row both ways, and a new game: which number is missing?
    {
      note: {
        uk: 'Увесь ряд 1–10 і назад, потім — яке число загубилось',
        en: 'The whole row 1–10 and back, then which number is missing',
        cs: 'Celá řada 1–10 a zpět, potom které číslo se ztratilo',
      },
      rounds: [
        { type: 'order', from: 1, to: 10 },
        { type: 'order', from: 10, to: 1 },
        { type: 'missing', from: 1, to: 10, count: 3 },
      ],
    },
  ],
})
