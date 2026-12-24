import { defineLesson } from '../kit/define-lesson.js'

/**
 * A pirate ship sails to the island: the voice says a way, and the child turns the wheel that way.
 * Trains telling left from right by their names.
 */
export default defineLesson({
  id: 'directions-ship',
  topic: 'directions',
  order: 1,
  title: { uk: 'Курс на острів', en: 'Course to the island', cs: 'Kurz na ostrov' },
  mechanic: 'steer',
  theme: 'voyage',
  content: 'directions',
  levels: [
    // The first turns of every leg are shown, the rest are by ear.
    {
      note: {
        uk: 'Перші два повороти кожного відрізка: потрібна стрілка світиться',
        en: 'The first two turns of each leg are shown: the right arrow glows',
        cs: 'První dvě zatáčky každého úseku: správná šipka svítí',
      },
      guide: 2,
    },
    // Voice only.
    {
      note: {
        uk: 'Напрямок тільки на слух',
        en: 'The way is told by voice only',
        cs: 'Směr se pozná jen podle hlasu',
      },
      guide: 0,
    },
    // The danger is named: a step of thinking more.
    {
      note: {
        uk: 'Голос каже, з якого боку небезпека, а кермо треба крутити в інший',
        en: 'The voice says which side the danger is on: steer the other way',
        cs: 'Hlas řekne, na které straně je nebezpečí: kormidluje se na druhou',
      },
      away: true,
    },
  ],
})
