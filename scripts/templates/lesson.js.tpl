import { defineLesson } from '../kit/define-lesson.js'

/**
 * TODO: one sentence - what the child does and what it trains.
 */
export default defineLesson({
  id: '__ID__',
  topic: '__TOPIC__',
  order: __ORDER__,
  // TODO: the real title, in all three languages.
  title: { uk: '__ID__', en: '__ID__', cs: '__ID__' },
  mechanic: '__MECHANIC__',
  theme: '__THEME__',
  content: '__CONTENT__',
  levels: [
    // Level 1 must let him succeed at once. Each next level adds exactly one new thing.
    // The settings a level may change are listed at the top of src/kit/mechanics/__MECHANIC__.js.
    {
      // TODO: one short sentence for the parent corner - what this level is, in all three languages.
      note: { uk: '__ID__', en: '__ID__', cs: '__ID__' },
    },
  ],
})
