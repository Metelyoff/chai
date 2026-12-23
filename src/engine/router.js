/**
 * @typedef {(match: RegExpMatchArray) => void | (() => void)} Enter opens a screen; may return its cleanup
 */

/**
 * Hash router: `#/` is the menu, `#/lesson/<id>` a lesson. The hash survives GitHub Pages'
 * sub-path and works offline, and the device's back button leaves a lesson the natural way.
 *
 * Leaving a lesson with the home button steps back in history instead of adding to it, so the
 * device's back button on the menu never drops the child into the lesson he has just left.
 *
 * @param {{ routes: [RegExp, Enter][], onError: (error: unknown) => void }} options
 */
export function createRouter({ routes, onError }) {
  /** @type {(() => void) | undefined} */
  let leave
  /** The path of the screen that is open. */
  let current = '/'
  /** Where `go()` was called from when it added the history entry we are on: one step back leads there. @type {string | undefined} */
  let cameFrom
  /** The hash change that is on its way was started by `go()`, not by the device's buttons or a link. */
  let byGo = false

  const path = () => location.hash.replace(/^#/, '') || '/'

  function resolve() {
    try {
      leave?.()
    } catch (error) {
      onError(error)
    }
    leave = undefined
    current = path()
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

  function onHashChange() {
    cameFrom = byGo ? current : undefined
    byGo = false
    resolve()
  }

  /** @param {string} target */
  function go(target) {
    if (path() === target) return resolve()
    byGo = true
    location.hash = target
  }

  /**
   * Leave the screen for `fallback`. Steps back in history when that is where we came from;
   * otherwise (the screen was opened by its address) `fallback` takes this screen's place.
   * @param {string} fallback
   */
  function back(fallback) {
    if (cameFrom === fallback) {
      // Forgotten at once: a second tap on the same button must not step back twice, out of the app.
      cameFrom = undefined
      history.back()
    } else if (path() === fallback) {
      resolve()
    } else {
      location.replace(`#${fallback}`)
    }
  }

  return {
    start() {
      window.addEventListener('hashchange', onHashChange)
      resolve()
    },
    go,
    back,
    path,
  }
}

/** @typedef {ReturnType<typeof createRouter>} Router */
