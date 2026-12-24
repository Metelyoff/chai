import { defineLesson } from '../kit/define-lesson.js'

/**
 * Stars with numbers are joined in order, and an animal shows in the night sky.
 * Trains the order of the numbers 1-20; a found constellation is kept between sessions.
 */
export default defineLesson({
  id: 'numbers-sky',
  topic: 'numbers',
  order: 5,
  title: { uk: "Сузір'я", en: 'Constellations', cs: 'Souhvězdí' },
  mechanic: 'connect',
  theme: 'night',
  content: 'numbers-big',
  levels: [
    // The game itself, on numbers he knows.
    {
      note: {
        uk: 'Два звірі, зорі від 1 до 10',
        en: 'Two animals, stars from 1 to 10',
        cs: 'Dvě zvířata, hvězdy od 1 do 10',
      },
      figures: { max: 10 },
      pick: 2,
    },
    // New numbers: 11-15. The voice says each of them before the tap.
    {
      note: {
        uk: 'Один звір, числа до 15',
        en: 'One animal, numbers up to 15',
        cs: 'Jedno zvíře, čísla do 15',
      },
      figures: { min: 11, max: 15 },
      pick: 1,
      nameFrom: 11,
    },
    // New numbers: 16-20.
    {
      note: {
        uk: 'Один великий звір, числа до 20',
        en: 'One big animal, numbers up to 20',
        cs: 'Jedno velké zvíře, čísla do 20',
      },
      figures: { min: 16, max: 20 },
      pick: 1,
      nameFrom: 11,
    },
  ],
})
