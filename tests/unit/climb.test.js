import { describe, expect, it } from 'vitest'
import { createClimb } from '../../src/kit/flow/climb.js'

/** A climb with this many steps already made. @param {number} length @param {number} made */
function climbAt(length, made) {
  const climb = createClimb(length)
  for (let i = 0; i < made; i++) climb.right()
  return climb
}

describe('climb', () => {
  it('starts at the bottom and is done after as many right steps as it is long', () => {
    const climb = createClimb(3)
    expect(climb.index).toBe(0)
    expect(climb.done).toBe(false)
    climb.right()
    climb.right()
    expect(climb.done).toBe(false)
    climb.right()
    expect(climb.index).toBe(3)
    expect(climb.done).toBe(true)
  })

  it('loses one step to a mistake', () => {
    const climb = climbAt(5, 3)
    expect(climb.canSlip).toBe(true)
    expect(climb.slip()).toBe(true)
    expect(climb.index).toBe(2)
  })

  it('has nothing to lose at the bottom', () => {
    const climb = createClimb(5)
    expect(climb.canSlip).toBe(false)
    expect(climb.slip()).toBe(false)
    expect(climb.index).toBe(0)
  })

  it('gives the lost step back with help, and never takes a second one for it', () => {
    const climb = climbAt(5, 3)
    expect(climb.helped).toBe(false)
    climb.slip()
    // Making the lost step again: a mistake here costs nothing more.
    expect(climb.helped).toBe(true)
    expect(climb.canSlip).toBe(false)
    expect(climb.slip()).toBe(false)
    expect(climb.index).toBe(2)
  })

  it('does not charge twice for the step that slipped', () => {
    const climb = climbAt(5, 3)
    climb.slip()
    climb.right()
    // Back at the step that was missed: now it only gets help.
    expect(climb.index).toBe(3)
    expect(climb.helped).toBe(true)
    expect(climb.canSlip).toBe(false)
  })

  it('treats the step after that as a fresh one', () => {
    const climb = climbAt(5, 3)
    climb.slip()
    climb.right()
    climb.right()
    expect(climb.index).toBe(4)
    expect(climb.helped).toBe(false)
    expect(climb.canSlip).toBe(true)
  })

  it('never costs more than one extra step for each step of the row', () => {
    const climb = createClimb(4)
    let answers = 0
    // The worst player: a mistake whenever one can cost something.
    while (!climb.done) {
      if (!climb.slip()) climb.right()
      answers += 1
      expect(climb.index).toBeGreaterThanOrEqual(0)
      expect(answers).toBeLessThan(50)
    }
    // 4 steps, 3 of them can slip once: 3 mistakes and 3 steps made again.
    expect(answers).toBe(4 + 3 * 2)
  })
})
