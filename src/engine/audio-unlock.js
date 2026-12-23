/**
 * Phones and tablets keep a page silent until the first touch. This wakes both the sound effects
 * and the speech engine from inside that touch, before any lesson needs them.
 *
 * @param {{ sfx: import('./sfx.js').Sfx, voice: import('./voice.js').Voice }} services
 */
export function installAudioUnlock({ sfx, voice }) {
  const unlock = () => {
    sfx.unlock()
    voice.unlock()
  }
  window.addEventListener('pointerdown', unlock, { capture: true, passive: true })
  window.addEventListener('keydown', unlock, { capture: true, passive: true })
}
