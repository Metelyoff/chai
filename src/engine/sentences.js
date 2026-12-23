/**
 * A spoken phrase is recorded sentence by sentence: "Це шість. А шукаємо дев'ять." is two recordings.
 * Whole sentences keep a natural intonation, which gluing "Знайди число " and "сім" together never does.
 */

/** @param {string} text */
const tidy = (text) => text.replace(/\s+/g, ' ').trim()

/**
 * Cut a text into its sentences. A sentence ends with `.`, `!`, `?` or `…`; the last one may end with nothing.
 * @param {string} text
 * @returns {string[]}
 */
export function splitSentences(text) {
  return (tidy(text).match(/[^.!?…]+[.!?…]*/g) ?? []).map(tidy).filter((sentence) => /[\p{L}\d]/u.test(sentence))
}

/**
 * The name of the recording of a sentence: `src/assets/audio/<lang>/<id>.mp3`.
 * FNV-1a over the UTF-16 units of the text. Files on disk carry this name, so it must never change.
 * @param {string} sentence
 * @returns {string} eight hex digits
 */
export function sentenceId(sentence) {
  const text = tidy(sentence)
  let hash = 0x811c9dc5
  for (let index = 0; index < text.length; index++) {
    hash ^= text.charCodeAt(index)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(16).padStart(8, '0')
}
