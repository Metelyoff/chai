import { registerSW } from 'virtual:pwa-register'

/**
 * Offline support and updates.
 *
 * A new version is never applied in the middle of a lesson: the page reloads to update, and a
 * reload would throw the child out of the game. The update waits until the menu is on screen.
 *
 * @param {{ enabled: boolean }} options off in test mode, where a cached build would hide fresh code
 */
export function createUpdater({ enabled }) {
  let waiting = false
  let safe = false
  /** @type {((reload?: boolean) => Promise<void>) | undefined} */
  let update

  function applyIfSafe() {
    if (!waiting || !safe) return
    waiting = false
    void update?.(true)
  }

  if (enabled) {
    update = registerSW({
      immediate: true,
      onNeedRefresh() {
        waiting = true
        applyIfSafe()
      },
    })
  }

  return {
    /** The menu says when a reload would not interrupt anything. @param {boolean} value */
    setSafe(value) {
      safe = value
      applyIfSafe()
    },
  }
}

/** @typedef {ReturnType<typeof createUpdater>} Updater */
