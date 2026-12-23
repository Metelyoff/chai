import { describe, expect, it } from 'vitest'
import { createQuestion } from '../../src/kit/flow/question.js'

describe('question', () => {
  it('accepts the right answer on the first try', () => {
    const question = createQuestion(7)
    expect(question.answer(7)).toEqual({ correct: true, first: true, mistakes: 0, highlight: false })
    expect(question.solved).toBe(true)
  })

  it('climbs the hint ladder: a spoken hint first, the glow after the second mistake', () => {
    const question = createQuestion(9)
    expect(question.answer(6)).toEqual({ correct: false, first: true, mistakes: 1, highlight: false })
    expect(question.answer(8)).toEqual({ correct: false, first: false, mistakes: 2, highlight: true })
    expect(question.answer(9)).toEqual({ correct: true, first: false, mistakes: 2, highlight: false })
    expect(question.mistakes).toBe(2)
  })

  it('ignores taps after it was solved', () => {
    const question = createQuestion(3)
    question.answer(3)
    expect(question.answer(4)).toBeNull()
    expect(question.mistakes).toBe(0)
  })

  it('compares ids loosely, so "7" from the page matches 7 from the content', () => {
    expect(createQuestion(7).answer('7')?.correct).toBe(true)
  })

  it('can glow sooner for a gentler level', () => {
    const question = createQuestion(2, { highlightAfter: 1 })
    expect(question.answer(5)?.highlight).toBe(true)
  })
})
