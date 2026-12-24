import { ZZFX, zzfx } from 'zzfx'

/**
 * ZzFX parameter lists. Order: volume, randomness, frequency, attack, sustain, release, shape,
 * shapeCurve, slide, deltaSlide, pitchJump, pitchJumpTime, repeatTime, noise, modulation,
 * bitCrush, delay, sustainVolume, decay, tremolo.
 *
 * Everything is short and soft. The "wrong" sound is a low, round bump: it marks the miss
 * without scolding.
 *
 * @type {Record<string, (number | undefined)[]>}
 */
const PRESETS = {
  tap: [0.5, 0, 660, 0, 0.01, 0.06, 1, 1.4],
  correct: [0.7, 0, 1175, 0, 0.05, 0.22, 1, 1.8, , , 587, 0.06],
  wrong: [0.5, 0, 196, 0.01, 0.05, 0.16, 0, 1, -1.5],
  pop: [0.5, 0, 420, 0, 0.01, 0.08, 0, 1.6, 8],
  whoosh: [0.35, 0, 240, 0.06, 0.1, 0.3, 4, 1.2, 6, , , , , 0.4],
  click: [0.5, 0, 180, 0, 0.01, 0.03, 2, 2.2],
  creak: [0.4, 0, 110, 0.03, 0.12, 0.2, 2, 0.6, 1.2, , , , , , 12],
  sparkle: [0.45, 0, 1568, 0, 0.03, 0.3, 1, 1.6, , , 784, 0.05, 0.08],
  thud: [0.6, 0, 90, 0, 0.03, 0.18, 0, 1.2, -1],
  // A gear lever dropping into its slot: a rough clack that falls to a lower knock.
  shift: [0.45, 0, 240, 0, 0.02, 0.05, 2, 1.8, , , -110, 0.025, , 0.2],
  // A step back: runners sliding over snow, a soft falling hiss. Not a buzzer.
  skid: [0.3, 0, 320, 0.03, 0.08, 0.22, 4, 1.4, -7, , , , , 0.5],
  // A wave over the rail: a burst of noise that falls and runs off.
  splash: [0.4, 0, 640, 0.01, 0.07, 0.32, 4, 1.1, -9, , , , , 1.1],
  // Sleigh bells: two high notes shaken fast, with a little echo.
  jingle: [0.8, 0, 2093, 0, 0.12, 0.35, 1, 1.5, , , 349, 0.03, 0.07, , , , 0.04, , , 0.5],
}

/**
 * C major from middle C, three octaves up to the C at 2093 Hz: one step per counted object.
 * A soft note above that turns into a squeak, so the scale ends there (see `noteFrequency`).
 */
const SCALE = [
  // C4 to B4
  261.63, 293.66, 329.63, 349.23, 392.0, 440.0, 493.88,
  // C5 to B5
  523.25, 587.33, 659.25, 698.46, 783.99, 880.0, 987.77,
  // C6 to B6
  1046.5, 1174.66, 1318.51, 1396.91, 1567.98, 1760.0, 1975.53,
  // C7
  2093.0,
]
/** Notes of the scale in one octave. */
const OCTAVE = 7

/**
 * The pitch of the n-th step of a count (1 = do), in Hz. It climbs for three octaves. A count that
 * goes on is folded down: every further note keeps its name and is played an octave lower, so it
 * goes round the top octave (re to do, re to do) and each step but the fold still climbs.
 * @param {number} step
 */
export function noteFrequency(step) {
  const index = Math.max(0, Math.round(step) - 1) || 0
  const top = SCALE.length - 1
  return SCALE[index <= top ? index : top - OCTAVE + 1 + ((index - top - 1) % OCTAVE)]
}

/** @typedef {keyof typeof PRESETS | (string & {})} SfxName */

/**
 * Sound effects. Synthesised, so there are no audio files to download or cache.
 * @param {{ enabled: () => boolean }} options
 */
export function createSfx({ enabled }) {
  const context = /** @type {AudioContext} */ (ZZFX.audioContext)

  /**
   * One soft note. @param {number} frequency @param {number} at seconds from now @param {number} length seconds
   */
  function tone(frequency, at, length) {
    const start = context.currentTime + at
    const oscillator = context.createOscillator()
    const gain = context.createGain()
    oscillator.type = 'triangle'
    oscillator.frequency.value = frequency
    gain.gain.setValueAtTime(0, start)
    gain.gain.linearRampToValueAtTime(0.28, start + 0.015)
    gain.gain.exponentialRampToValueAtTime(0.001, start + length)
    oscillator.connect(gain).connect(context.destination)
    oscillator.start(start)
    oscillator.stop(start + length + 0.02)
  }

  return {
    /** @param {SfxName} name */
    play(name) {
      const preset = PRESETS[name]
      if (!enabled() || !preset) return
      try {
        zzfx(...preset)
      } catch {
        // A sound that fails to play must never break a lesson.
      }
    },

    /** The n-th note of the scale (1 = do): counting aloud climbs a ladder of notes. @param {number} step */
    note(step) {
      if (!enabled()) return
      tone(noteFrequency(step), 0, 0.35)
    },

    /** A short rising tune for a finished stage (`big` adds the top note for the final win). @param {boolean} [big] */
    fanfare(big = false) {
      if (!enabled()) return
      const notes = big ? [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5] : [523.25, 659.25, 783.99]
      notes.forEach((frequency, i) => tone(frequency, i * 0.13, i === notes.length - 1 ? 0.6 : 0.2))
    },

    /** Browsers start audio muted until a touch. Call from every touch: iOS mutes again after a call or a lock. */
    unlock() {
      if (context.state !== 'running') context.resume().catch(() => {})
    },

    names: Object.keys(PRESETS),
  }
}

/** @typedef {ReturnType<typeof createSfx>} Sfx */
