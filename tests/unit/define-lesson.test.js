import { describe, expect, it } from 'vitest'
import { defineLesson } from '../../src/kit/define-lesson.js'

const base = {
  id: 'numbers-test',
  topic: 'numbers',
  title: { uk: 'Проба', en: 'Test', cs: 'Zkouška' },
  mechanic: 'choose',
  theme: 'pirate',
  content: 'numbers',
}
const easy = { uk: 'Клавіші на місцях', en: 'Keys in place', cs: 'Klávesy na místě' }
const hard = { uk: 'Клавіші перемішані', en: 'Keys shuffled', cs: 'Klávesy zamíchané' }

describe('defineLesson', () => {
  it('keeps what a level changes apart from the note that explains it to a parent', () => {
    const lesson = defineLesson({
      ...base,
      levels: [
        { note: easy, shuffle: false },
        { note: hard, shuffle: true },
      ],
    })
    expect(lesson.levels).toEqual([{ shuffle: false }, { shuffle: true }])
    expect(lesson.levelNotes).toEqual([easy, hard])
  })

  it('refuses a level without a note, naming the lesson and the level', () => {
    const forgotten = /** @type {any} */ ({ shuffle: true })
    expect(() => defineLesson({ ...base, levels: [{ note: easy }, forgotten] })).toThrow(
      'Lesson "numbers-test": levels[1].note.uk is missing',
    )
  })

  it('refuses a note that lacks one of the three languages', () => {
    expect(() => defineLesson({ ...base, levels: [{ note: { uk: 'Так', en: 'Yes', cs: ' ' } }] })).toThrow(
      'Lesson "numbers-test": levels[0].note.cs is missing',
    )
  })
})
