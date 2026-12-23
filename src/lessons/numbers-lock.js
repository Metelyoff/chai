import { defineLesson } from '../kit/define-lesson.js'

// A phone keypad: 1–9, then 0.
const KEYPAD = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0]

/**
 * Treasure lock: the octopus names a digit, the child finds it on the lock.
 * Three digits open a chest, three chests make a session.
 */
export default defineLesson({
  id: 'numbers-lock',
  topic: 'numbers',
  order: 1,
  title: { uk: 'Замок від скарбу', en: 'Treasure lock', cs: 'Zámek od pokladu' },
  mechanic: 'choose',
  theme: 'pirate',
  content: 'numbers',
  levels: [
    // Keys in their usual places; zero is new, so it is asked less often at first.
    {
      note: {
        uk: 'Клавіші на звичних місцях, як на телефоні',
        en: 'Keys in their usual places, as on a phone',
        cs: 'Klávesy na obvyklých místech, jako na telefonu',
      },
      pool: KEYPAD,
      shuffle: false,
      weights: { 0: 0.35 },
    },
    // Same digits, shuffled: now only the shape of the digit helps, not its place.
    {
      note: {
        uk: 'Ті самі цифри, але перемішані',
        en: 'The same digits, shuffled',
        cs: 'Stejné číslice, ale zamíchané',
      },
      pool: KEYPAD,
      shuffle: true,
    },
  ],
})
