import { describe, expect, it, vi } from 'vitest'

// ZzFX opens an audio output the moment it is loaded, and there is none outside a browser.
// The scale is plain arithmetic and needs no sound.
vi.mock('zzfx', () => ({ ZZFX: {}, zzfx: () => {} }))

const { noteFrequency } = await import('../../src/engine/sfx.js')

describe('the scale that counting climbs', () => {
  it('starts with the eleven notes it always had', () => {
    const first = Array.from({ length: 11 }, (_, index) => noteFrequency(index + 1))
    expect(first).toEqual([261.63, 293.66, 329.63, 349.23, 392.0, 440.0, 493.88, 523.25, 587.33, 659.25, 698.46])
  })

  it('goes on in C major past the eleventh note', () => {
    // G5, A5, B5, C6, then on to the C three octaves above the first note.
    expect([12, 13, 14, 15].map(noteFrequency)).toEqual([783.99, 880.0, 987.77, 1046.5])
    expect(noteFrequency(20)).toBe(1760.0)
    expect(noteFrequency(22)).toBe(2093.0)
  })

  it('climbs with every step for the twenty-two steps of three octaves', () => {
    for (let step = 2; step <= 22; step++) expect(noteFrequency(step)).toBeGreaterThan(noteFrequency(step - 1))
  })

  it('folds down an octave instead of going shrill, keeps the name of the note and climbs again', () => {
    // After the top C would come D7 (2349 Hz): it is played as D6, and the scale climbs back to the top C.
    expect([23, 24, 25, 26, 27, 28, 29].map(noteFrequency)).toEqual([1174.66, 1318.51, 1396.91, 1567.98, 1760.0, 1975.53, 2093.0])
    expect(noteFrequency(30)).toBe(1174.66)
    expect(noteFrequency(36)).toBe(2093.0)
  })

  it('never leaves the three octaves, however far the counting goes', () => {
    for (let step = 1; step <= 500; step++) {
      const frequency = noteFrequency(step)
      expect(frequency).toBeGreaterThanOrEqual(261.63)
      expect(frequency).toBeLessThanOrEqual(2093.0)
    }
  })

  it('plays the first note for a step before the first, and the nearest note for a step in between', () => {
    expect(noteFrequency(0)).toBe(261.63)
    expect(noteFrequency(-3)).toBe(261.63)
    expect(noteFrequency(2.4)).toBe(293.66)
    expect(noteFrequency(Number.NaN)).toBe(261.63)
  })
})
