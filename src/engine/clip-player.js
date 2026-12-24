/**
 * Plays the recorded sentences through Web Audio, on the context the sound effects already use:
 * one touch wakes both, and a clip can be cut off at once.
 *
 * @typedef {object} Clip a recording that is ready to be heard
 * @property {number} seconds how long it is
 * @property {(onEnd: () => void, options?: { rate?: number }) => () => void} start play it now; returns
 *   a function that silences it at once. `onEnd` is not called for a clip that was silenced. Throws
 *   when it cannot play. `rate` above 1 plays it faster and higher.
 *
 * @typedef {object} ClipPlayer
 * @property {(url: string) => Promise<Clip>} load rejects when the file or the sound of the device is
 *   not available; may also take for ever, so the caller keeps the time
 */

/** Decoded sound is some fifty times bigger than the file, and old tablets are short of memory. */
const KEEP = 12

/**
 * @param {object} deps
 * @param {AudioContext} deps.context
 * @param {(url: string) => Promise<Response>} [deps.fetchFile]
 * @param {number} [deps.keep] how many decoded clips stay in memory
 * @returns {ClipPlayer}
 */
export function createClipPlayer({ context, fetchFile = (url) => fetch(url), keep = KEEP }) {
  /** Decoded clips, the one used last at the end. @type {Map<string, AudioBuffer>} */
  const buffers = new Map()

  // A phone suspends the sound after a call or a lock; without a touch it may refuse to come back.
  async function wake() {
    if (context.state !== 'running') await context.resume()
    assertAwake()
  }

  function assertAwake() {
    if (context.state !== 'running') throw new Error(`Audio is ${context.state}`)
  }

  /** @param {string} url */
  async function decode(url) {
    const known = buffers.get(url)
    if (known) return known
    const response = await fetchFile(url)
    if (!response.ok) throw new Error(`${response.status} for ${url}`)
    return context.decodeAudioData(await response.arrayBuffer())
  }

  /** @param {string} url @param {AudioBuffer} buffer */
  function remember(url, buffer) {
    buffers.delete(url)
    buffers.set(url, buffer)
    for (const oldest of buffers.keys()) {
      if (buffers.size <= keep) break
      buffers.delete(oldest)
    }
  }

  return {
    async load(url) {
      const [buffer] = await Promise.all([decode(url), wake()])
      remember(url, buffer)
      return {
        seconds: buffer.duration,
        start(onEnd, { rate = 1 } = {}) {
          assertAwake()
          const source = context.createBufferSource()
          source.buffer = buffer
          source.playbackRate.value = rate
          source.connect(context.destination)
          source.onended = () => {
            source.disconnect()
            onEnd()
          }
          source.start()
          return () => {
            source.onended = null
            source.stop()
            source.disconnect()
          }
        },
      }
    },
  }
}
