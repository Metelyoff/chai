import { describe, expect, it } from 'vitest'
import { ANSWER_AT, pullFor, resist } from '../../src/kit/ui/wheel.js'

describe('the resistance of the wheel', () => {
  it('stands still in the middle and turns the way the hand goes', () => {
    expect(resist(0)).toBe(0)
    expect(resist(0.3)).toBeGreaterThan(0)
    expect(resist(-0.3)).toBe(-resist(0.3))
  })

  it('gets harder the further it is turned', () => {
    const angles = [0, 0.2, 0.4, 0.6, 0.8].map((pull) => resist(pull))
    const gains = angles.slice(1).map((angle, index) => angle - angles[index])
    for (let i = 1; i < gains.length; i++) expect(gains[i]).toBeLessThan(gains[i - 1])
    for (const gain of gains) expect(gain).toBeGreaterThan(0)
  })

  it('never goes past a quarter turn, however far the hand goes', () => {
    expect(resist(1000)).toBeLessThan(90)
  })

  it('answers after a comfortable pull of less than half its width', () => {
    expect(resist(0.2)).toBeLessThan(ANSWER_AT)
    expect(resist(0.45)).toBeGreaterThan(ANSWER_AT)
  })

  it('a stiff side does not answer to a pull across its whole width, but still gives a little', () => {
    expect(resist(1, true)).toBeLessThan(ANSWER_AT)
    expect(resist(0.4, true)).toBeGreaterThan(3)
  })

  it('knows the pull that holds an angle, so a wheel caught on its way back does not jump', () => {
    for (const stiff of [false, true]) {
      for (const angle of [-60, -12, 0, 5, 41, 80]) expect(resist(pullFor(angle, stiff), stiff)).toBeCloseTo(angle)
    }
  })
})
