import { h } from '../engine/dom.js'
import { starsFor } from '../engine/progress.js'
import { Aborted, createScope } from '../engine/scope.js'
import { play } from './anim.js'
import { createSession } from './flow/round.js'
import { attachLean } from './lean.js'
import { showCelebration } from './ui/celebration.js'
import { createPrompt } from './ui/prompt.js'

/**
 * @typedef {object} Run
 * @property {import('./types.js').Mechanic | undefined} mechanic
 * @property {import('./types.js').Theme} theme
 * @property {import('./types.js').Content} content
 * @property {Record<string, any>} level the lesson's settings for this level
 * @property {number} levelIndex
 * @property {import('./types.js').Lesson} [lesson] set for a real lesson; a showcase run has none
 * @property {import('./types.js').Services} ctx
 * @property {() => void} onHome
 * @property {() => void} onAgain
 * @property {(error: unknown) => void} onError
 */

/**
 * Put a lesson on the screen and play it to the end.
 *
 * Layout: a decorative scene (top in portrait, left in landscape) with the two round buttons
 * over it, and the board with the answer tiles in the rest. Nothing to tap sits at the bottom edge.
 * A mechanic whose board may lie over the scene (`layout: 'overlay'`), in a theme whose scene can
 * be the whole screen (`backdrop`), gets exactly that: `stage--overlay`, the board in the sky.
 *
 * @param {HTMLElement} root
 * @param {Run} run
 * @returns {() => void} leave the lesson: stops every sound, timer and animation
 */
export function runLesson(root, run) {
  const { mechanic, theme, content, lesson, ctx } = run
  const scope = createScope({ speed: ctx.speed })
  const overlay = mechanic?.layout === 'overlay' && theme.backdrop === true

  const scene = h('div', { class: 'stage__scene' })
  const board = h('div', { class: 'stage__board' })
  const stage = h(
    'div',
    {
      class: `stage theme-${theme.id} mech-${mechanic?.id ?? 'custom'}${overlay ? ' stage--overlay' : ''}`,
      data: { lesson: lesson?.id, level: run.levelIndex, state: 'playing' },
    },
    scene,
    board,
  )
  root.replaceChildren(stage)
  scope.add(() => {
    ctx.voice.stop()
    stage.remove()
  })

  const refs = theme.build(scene, ctx)
  const prompt = createPrompt({ ctx, scope, onHome: run.onHome })
  // Over a scene that is the whole screen the board lies above it, so the buttons go above both.
  ;(overlay ? stage : scene).append(prompt.element)
  attachLean(stage, { ctx, scope })

  const session = createSession({ ctx, scope, theme, refs, content, stage, prompt })
  /** @type {import('./types.js').Game} */
  const game = { board, content, theme, level: { ...mechanic?.defaults, ...run.level }, session, ctx, scope }

  async function playThrough() {
    if (lesson?.mount) await lesson.mount(game)
    else if (mechanic) await mechanic.run(game)

    const stars = starsFor(session.mistakes)
    const lang = ctx.i18n.lang
    const result = lesson
      ? ctx.progress.recordRun(lang, lesson.id, { stars, levels: lesson.levels.length })
      : { levelUp: false }
    stage.dataset.stars = String(stars)
    stage.dataset.state = 'won'

    ctx.sfx.fanfare(true)
    const speech = ctx.voice.say(lang, [
      ...ctx.i18n.phraseParts(theme.phrases.win),
      { text: ' ' },
      ...ctx.i18n.parts(result.levelUp ? 'levelUp' : 'win'),
    ])
    await play(scope, theme.timelines.win(refs, ctx))
    await showCelebration({
      stage,
      stars,
      levelUp: result.levelUp,
      ctx,
      scope,
      onAgain: run.onAgain,
      onHome: run.onHome,
    })
    await scope.wait(speech)
  }

  playThrough().catch((error) => {
    // Going home mid-lesson is not an error.
    if (!(error instanceof Aborted)) run.onError(error)
  })

  return () => scope.dispose()
}
