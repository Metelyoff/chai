/**
 * @typedef {(match: RegExpMatchArray) => void | (() => void)} Enter opens a screen; may return its cleanup
 */

/**
 * Hash router: `#/` is the menu, `#/lesson/<id>` a lesson. The hash survives GitHub Pages'
 * sub-path and works offline, and the device's back button leaves a lesson the natural way.
 *
 * @param {{ routes: [RegExp, Enter][], onError: (error: unknown) => void }} options
 */
export function createRouter({ routes, onError }) {
  /** @type {(() => void) | undefined} */
  let leave

  const path = () => location.hash.replace(/^#/, '') || '/'

  function resolve() {
    try {
      leave?.()
    } catch (error) {
      onError(error)
    }
    leave = undefined
    const current = path()
    for (const [pattern, enter] of routes) {
      const match = current.match(pattern)
      if (!match) continue
      try {
        leave = enter(match) ?? undefined
      } catch (error) {
        onError(error)
      }
      return
    }
    go('/')
  }

  /** @param {string} target */
  function go(target) {
    if (path() === target) resolve()
    else location.hash = target
  }

  return {
    start() {
      window.addEventListener('hashchange', resolve)
      resolve()
    },
    go,
    path,
  }
}

/** @typedef {ReturnType<typeof createRouter>} Router */
