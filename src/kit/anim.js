import gsap from 'gsap'

export { gsap }

/*
 * Why GSAP and not CSS here: a lesson is a chain of moments that must be awaited one after
 * another (the tile pops, then the lock clicks, then the chest opens) and killed as one when the
 * child leaves. Plain state changes (pressed, hint glow, idle bobbing) stay in CSS.
 * Timelines touch only transforms and opacity.
 */

/**
 * Play a timeline to its end. Leaving the screen kills it and rejects with `Aborted`.
 * A timeline that somehow never completes is given up on shortly after its own length.
 *
 * @param {import('../engine/scope.js').Scope} scope
 * @param {gsap.core.Timeline | void} timeline
 * @returns {Promise<void>}
 */
export function play(scope, timeline) {
  if (!timeline) return Promise.resolve()
  scope.add(() => timeline.kill())
  const finished = new Promise((resolve) => {
    timeline.eventCallback('onComplete', () => resolve(undefined))
    if (timeline.totalDuration() === 0) resolve(undefined)
  })
  // gsap's own clock is sped up in test mode, and so is scope.delay: the two stay in step.
  const guard = scope.delay(timeline.totalDuration() * 1000 + 600).catch(() => {})
  return scope.wait(Promise.race([finished, guard])).then(() => {})
}

/** A happy bounce for the thing that was just tapped right. @param {Element} target */
export function pop(target) {
  return gsap
    .timeline()
    .to(target, { scale: 1.16, duration: 0.12, ease: 'power2.out' })
    .to(target, { scale: 1, duration: 0.34, ease: 'back.out(3)' })
}

/** A "not this one" shake: clear, short, not scary. @param {Element} target */
export function wobble(target) {
  return gsap.timeline().to(target, {
    keyframes: { rotation: [0, -8, 7, -5, 3, 0], x: [0, -7, 6, -4, 2, 0] },
    duration: 0.5,
    ease: 'power1.inOut',
  })
}
