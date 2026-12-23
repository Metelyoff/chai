import { defineLesson } from '../kit/define-lesson.js'

/**
 * Elves race on sleds, and a sled goes faster when its gears are shifted in order.
 * Trains the order of the numbers 1-10: up, from any number on, and down.
 */
export default defineLesson({
  id: 'numbers-sled',
  topic: 'numbers',
  order: 4,
  title: { uk: 'Перегони ельфів', en: 'Elf sled race', cs: 'Závod elfů na saních' },
  mechanic: 'shift',
  theme: 'winter',
  content: 'numbers',
  levels: [
    // The gearbox grows by one gear each race.
    {
      note: {
        uk: 'Короткі ряди від одиниці: 1–3, 1–4, 1–5',
        en: 'Short rows from one: 1–3, 1–4, 1–5',
        cs: 'Krátké řady od jedničky: 1–3, 1–4, 1–5',
      },
      rounds: [
        { from: 1, to: 3 },
        { from: 1, to: 4 },
        { from: 1, to: 5 },
      ],
    },
    // A long gearbox.
    {
      note: {
        uk: 'Довгі ряди від одиниці: 1–6, 1–10',
        en: 'Long rows from one: 1–6, 1–10',
        cs: 'Dlouhé řady od jedničky: 1–6, 1–10',
      },
      rounds: [
        { from: 1, to: 6 },
        { from: 1, to: 10 },
      ],
    },
    // Starting from the middle.
    {
      note: {
        uk: 'Ряд починається не з одиниці: 3–7, 5–9, 6–10',
        en: 'The row does not start from one: 3–7, 5–9, 6–10',
        cs: 'Řada nezačíná jedničkou: 3–7, 5–9, 6–10',
      },
      rounds: [
        { from: 3, to: 7 },
        { from: 5, to: 9 },
        { from: 6, to: 10 },
      ],
    },
    // Braking: shifting down.
    {
      note: {
        uk: 'Гальмування, числа назад: 5–1, 8–4, 10–6',
        en: 'Braking, numbers backwards: 5–1, 8–4, 10–6',
        cs: 'Brzdění, čísla pozpátku: 5–1, 8–4, 10–6',
      },
      rounds: [
        { from: 5, to: 1 },
        { from: 8, to: 4 },
        { from: 10, to: 6 },
      ],
    },
  ],
})
