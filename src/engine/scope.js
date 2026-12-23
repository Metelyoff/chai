/** Thrown into everything that was still waiting when its screen closed. */
export class Aborted extends Error {
  constructor() {
    super('aborted')
    this.name = 'Aborted'
  }
}

/**
 * Owns the timers, listeners and pending waits of one screen, so leaving the screen stops them all.
 * A lesson is written as plain `await` steps; when the child goes home mid-step, the awaited
 * promise rejects with `Aborted` and the lesson simply ends.
 *
 * @param {{ speed?: number }} [options] `speed` above 1 shortens delays (test mode)
 */
export function createScope({ speed = 1 } = {}) {
  let disposed = false
  /** @type {Set<() => void>} */
  const cleanups = new Set()

  /** @param {() => void} cleanup @returns {() => void} removes and runs it early */
  function add(cleanup) {
    if (disposed) {
      cleanup()
      return () => {}
    }
    cleanups.add(cleanup)
    return () => {
      if (cleanups.delete(cleanup)) cleanup()
    }
  }

  return {
    speed,
    get disposed() {
      return disposed
    },
    add,

    /** @param {number} ms @returns {Promise<void>} */
    delay(ms) {
      return new Promise((resolve, reject) => {
        if (disposed) return reject(new Aborted())
        const abort = () => {
          clearTimeout(id)
          reject(new Aborted())
        }
        const id = setTimeout(() => {
          cleanups.delete(abort)
          resolve()
        }, ms / speed)
        cleanups.add(abort)
      })
    },

    /** @param {() => void} fn @param {number} ms @returns {() => void} cancel */
    timeout(fn, ms) {
      const cancel = add(() => clearTimeout(id))
      const id = setTimeout(() => {
        cancel()
        fn()
      }, ms / speed)
      return cancel
    },

    /**
     * Wait for a promise, but stop waiting when the screen closes.
     * @template T
     * @param {Promise<T> | PromiseLike<T>} promise
     * @returns {Promise<T>}
     */
    wait(promise) {
      return new Promise((resolve, reject) => {
        if (disposed) return reject(new Aborted())
        const abort = () => reject(new Aborted())
        cleanups.add(abort)
        Promise.resolve(promise).then(
          (value) => {
            cleanups.delete(abort)
            resolve(value)
          },
          (error) => {
            cleanups.delete(abort)
            reject(error)
          },
        )
      })
    },

    /**
     * @param {EventTarget} target
     * @param {string} type
     * @param {(event: any) => void} handler
     * @param {AddEventListenerOptions} [options]
     */
    on(target, type, handler, options) {
      target.addEventListener(type, handler, options)
      return add(() => target.removeEventListener(type, handler, options))
    },

    dispose() {
      if (disposed) return
      disposed = true
      for (const cleanup of [...cleanups]) cleanup()
      cleanups.clear()
    },
  }
}

/** @typedef {ReturnType<typeof createScope>} Scope */
