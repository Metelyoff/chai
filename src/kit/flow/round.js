import { onTap } from '../../engine/dom.js'
import { play } from '../anim.js'
import { createQuestion } from './question.js'

/** @typedef {import('../types.js').ItemId} ItemId */
/** @typedef {import('../types.js').Part} Part */

/** Silence before the task repeats itself. */
const IDLE_MS = 8000
/** After this many unanswered repeats the game stops talking to an empty room. */
const MAX_REPEATS = 3
/** Taps are ignored this long after a mistake, so tapping everything does not solve the task. */
const LOCK_MS = 800
/** How many taps ahead are kept: more than a row has, less than a child mashing for a minute makes. */
const MAX_AHEAD = 12

/**
 * @typedef {object} Ask
 * @property {ItemId} expected
 * @property {Map<ItemId, HTMLElement>} tiles the answers on the board that can be tapped now
 * @property {Part[]} prompt what to say
 * @property {Part[]} [reprompt] what to say on a repeat (default: the prompt)
 * @property {string} [visual] shown next to the speaker when the device cannot speak
 * @property {boolean} [silent] do not say the prompt now (it was said for the whole stage)
 * @property {boolean | 'found' | 'name'} [announce] how to name the answer when it is found: `'found'` or true is
 *   a glad sentence ("Так, сім!", the default), `'name'` the bare name, for counting; false says nothing
 * @property {boolean} [echo] after the name the theme's character says it once more in a funny voice, if the
 *   theme has one (`Theme.echo`)
 * @property {(got: ItemId, mistakes: number) => Part[]} [hint] what to say after a mistake
 * @property {() => void} [onCorrect] replaces the usual "right" sound, and runs before the scene moves
 * @property {(mistakes: number) => void | Promise<void>} [onMistake] extra help from the mechanic
 * @property {(again: boolean) => void} [onReady] an answer that was begun too early may be given now: the task was
 *   said (`again` is false), or the pause after a mistake is over (true). For a control that can be held
 * @property {boolean} [oneTry] a wrong tap ends the question too, after the usual reaction; it is then not solved,
 *   and the mechanic decides what comes next
 * @property {number} [glowAfter] mistakes before the right answer glows (default 2); 0: it glows from the start
 * @property {boolean} [record] false keeps the answer out of the statistics (default true): a repeat with help
 *   says nothing about what he knows
 * @property {boolean} [ahead] the row is known (the next answer follows from the last): taps that come while the
 *   scene is still answering are kept and answer the next questions in turn. Only taps that turn out right are
 *   taken; the first one that does not empties the queue without a word, so tapping everything is worth nothing
 * @property {ItemId[]} [upcoming] with `ahead`: the answers of the questions after this one, in order, when the
 *   mechanic knows them. A tap ahead is then shown as taken only when it is the next of them. Any other ends the
 *   tapping ahead at once and is not shown as taken: a tile that sinks in and comes back without a word looks
 *   like an answer that was accepted and then forgotten
 */

/**
 * One play-through of a lesson, as every mechanic sees it.
 *
 * This is the part all lessons share: say the task, wait for a tap, react, climb the hint ladder,
 * keep the statistics, move the scene. A mechanic only decides what to ask and which tiles exist.
 *
 * @param {object} deps
 * @param {import('../types.js').Services} deps.ctx
 * @param {import('../../engine/scope.js').Scope} deps.scope
 * @param {import('../types.js').Theme} deps.theme
 * @param {import('../types.js').SceneRefs} deps.refs
 * @param {import('../types.js').Content} deps.content
 * @param {HTMLElement} deps.stage
 * @param {import('../ui/prompt.js').Prompt} deps.prompt
 */
export function createSession({ ctx, scope, theme, refs, content, stage, prompt }) {
  let mistakes = 0
  let groups = 1
  let group = -1
  let steps = 1
  let step = 0
  let questions = 0
  /** A question is waiting, and an answer given now is taken. */
  let open = false
  /** Said once, in front of the first task. @type {Part[]} */
  let intro = []
  /** Starts the silence of the question in play over. */
  let restartIdle = () => {}
  /** Taps that came while the scene was still answering the last one. @type {{ id: ItemId, tile: HTMLElement }[]} */
  const early = []
  /** Stops listening for them. */
  let stopEarly = () => {}

  function dropEarly() {
    for (const { tile } of early) delete tile.dataset.ahead
    early.length = 0
  }

  /**
   * A child who knows the row taps faster than the story moves: keep his taps, and show each as taken.
   * @param {Map<ItemId, HTMLElement>} tiles @param {HTMLElement} answered just tapped: a second tap on it means nothing
   * @param {ItemId[]} [upcoming] the answers that follow, if the mechanic told them (see `upcoming` of an ask)
   */
  function listenAhead(tiles, answered, upcoming) {
    stopEarly()
    /** @type {(() => void)[]} */
    const offs = []
    for (const [id, tile] of tiles) {
      if (tile === answered) continue
      offs.push(
        onTap(tile, () => {
          if (early.length >= MAX_AHEAD || early.some((tap) => tap.tile === tile)) return
          // Known to be out of turn: not taken, and nothing after it is. What was taken before it stays.
          if (upcoming && String(upcoming[early.length]) !== String(id)) return stopEarly()
          tile.dataset.ahead = ''
          early.push({ id, tile })
        }),
      )
    }
    stopEarly = () => {
      offs.forEach((off) => off())
      stopEarly = () => {}
    }
  }
  scope.add(() => {
    stopEarly()
    dropEarly()
  })

  const lang = () => ctx.i18n.lang

  /** @param {ItemId} id */
  const item = (id) => content.items.find((entry) => String(entry.id) === String(id))

  /** The name of an item as a piece of a spoken phrase. @param {ItemId} id @returns {Part} */
  function itemPart(id) {
    return { text: item(id)?.names[lang()] ?? String(id) }
  }

  /** @param {Part[]} parts @returns {Promise<boolean>} */
  const say = (parts) => ctx.voice.say(lang(), parts)

  /**
   * The theme's character repeats the name in its funny voice. When the recording cannot be played it
   * only moves. @param {ItemId} id
   */
  async function echo(id) {
    if (!theme.echo) return
    const { rate, times = 2 } = theme.echo
    await Promise.all([
      ctx.voice.say(lang(), [itemPart(id)], { rate, times }),
      // Going home stops it, and nobody may be waiting for the speech yet.
      play(scope, theme.timelines.echo?.(refs, ctx)).catch(() => {}),
    ])
  }

  return {
    itemPart,

    /** Wrong answers in the whole session. */
    get mistakes() {
      return mistakes
    },

    /** Is an answer given now taken? Not between questions, nor in the pause after a mistake. */
    get open() {
      return open
    },

    /** Say something and wait for it (or for the screen to close). @param {Part[]} parts */
    say(parts) {
      return scope.wait(say(parts))
    },

    /** The child is doing something useful (counting): do not repeat the task over him. */
    busy() {
      restartIdle()
    },

    /** @param {{ groups: number }} plan how many stages the session has */
    start(plan) {
      groups = plan.groups
      intro = ctx.i18n.phraseParts(theme.phrases.intro)
      stage.dataset.groups = String(groups)
    },

    /** A new stage begins: a new chest, a new rocket. @param {{ steps: number }} plan */
    async beginGroup(plan) {
      group += 1
      step = 0
      steps = plan.steps
      stage.dataset.group = String(group)
      await play(scope, theme.timelines.enter?.(refs, { group, groups, steps }, ctx))
    },

    /**
     * The stage loses the step made last (a mechanic where a mistake costs one), and the scene
     * shows it. Resolves when the scene is still again.
     */
    async stepBack() {
      step = Math.max(0, step - 1)
      await play(scope, theme.timelines.regress?.(refs, { group, groups, step, steps }, ctx))
    },

    /**
     * Something comes up before a question: straight ahead or at a side of the scene. Resolves when
     * it is there. A mechanic need not wait: it may ask its question meanwhile.
     * @param {{ side: 'ahead' | 'left' | 'right' }} info @returns {Promise<void>}
     */
    approach(info) {
      const shown = play(scope, theme.timelines.approach?.(refs, info, ctx))
      // When nobody waits, going home meanwhile is not an error.
      shown.catch(() => {})
      return shown
    },

    /**
     * Ask one question and resolve when it was answered right, or with `oneTry` when it was answered at all.
     * @param {Ask} ask
     * @returns {Promise<{ mistakes: number, solved: boolean }>}
     */
    ask(ask) {
      return scope.wait(
        new Promise((resolve, reject) => {
          const question = createQuestion(ask.expected, { highlightAfter: ask.glowAfter })
          const reprompt = ask.reprompt ?? ask.prompt
          let locked = false
          /** The question ended, solved or not: nothing of it may speak again. */
          let over = false
          let repeats = 0
          let cancelIdle = () => {}
          /** @type {(() => void)[]} */
          const offs = []

          // A tap ahead answers this question if it is the right one; any other ends the run of them.
          stopEarly()
          const tapped = ask.ahead ? early.shift() : undefined
          if (tapped) delete tapped.tile.dataset.ahead
          const ahead =
            tapped && String(tapped.id) === String(ask.expected) && ask.tiles.get(tapped.id) === tapped.tile
              ? tapped
              : undefined
          if (!ahead) dropEarly()

          questions += 1
          step += 1
          stage.dataset.q = String(questions)
          // Tests read the answer from here; a child never sees it.
          if (ctx.isTest) stage.dataset.expected = String(ask.expected)

          function armIdle() {
            cancelIdle()
            if (repeats >= MAX_REPEATS || scope.disposed) return
            cancelIdle = scope.timeout(() => {
              repeats += 1
              speak(reprompt)
            }, IDLE_MS)
          }

          /** The silence is measured from the end of the phrase. @param {Part[]} parts */
          function speak(parts) {
            cancelIdle()
            return say(parts).then((spoken) => {
              if (!over) armIdle()
              return spoken
            })
          }

          function cleanup() {
            over = true
            open = false
            cancelIdle()
            restartIdle = () => {}
            offs.forEach((off) => off())
            for (const tile of ask.tiles.values()) delete tile.dataset.hint
            prompt.set({})
          }

          /** @param {ItemId} id @param {HTMLElement} tile */
          async function onAnswer(id, tile) {
            if (locked) return
            const verdict = question.answer(id)
            if (!verdict) return
            repeats = 0
            if (verdict.first && ask.record !== false) ctx.progress.recordAnswer(lang(), content.id, ask.expected, id)

            if (!verdict.correct) {
              mistakes += 1
              locked = true
              open = false
              ctx.sfx.play('wrong')
              tile.dataset.wrong = ''
              speak(
                ask.hint?.(id, verdict.mistakes) ??
                  ctx.i18n.parts('wrongHint', { got: itemPart(id), want: itemPart(ask.expected) }),
              )
              if (verdict.highlight) {
                const target = ask.tiles.get(ask.expected)
                if (target) target.dataset.hint = ''
              }
              await Promise.all([play(scope, theme.timelines.wrong(refs, tile, ctx)), scope.delay(LOCK_MS)])
              delete tile.dataset.wrong
              await ask.onMistake?.(verdict.mistakes)
              if (ask.oneTry) {
                cleanup()
                step -= 1
                resolve({ mistakes: question.mistakes, solved: false })
                return
              }
              locked = false
              open = true
              ask.onReady?.(true)
              return
            }

            locked = true
            cleanup()
            if (ask.ahead) listenAhead(ask.tiles, tile, ask.upcoming)
            if (ask.onCorrect) ask.onCorrect()
            else ctx.sfx.play('correct')
            const groupDone = step >= steps
            // Naming what was found ties the symbol to the word once more.
            const name = itemPart(ask.expected)
            const announce = ask.announce ?? 'found'
            let speech =
              announce === false
                ? Promise.resolve(false)
                : say(announce === 'name' ? [name] : ctx.i18n.parts('found', { name }))
            if (ask.echo) speech = speech.then(() => !scope.disposed && echo(ask.expected).then(() => true))
            if (groupDone && group < groups - 1) {
              const praise = ctx.i18n.list('praise')
              speech = speech.then(
                () =>
                  !scope.disposed &&
                  say([
                    ...ctx.i18n.phraseParts(theme.phrases.groupDone),
                    { text: ' ' },
                    ...ctx.i18n.parts('praise', {}, ctx.rng.int(praise.length)),
                  ]),
              )
            }
            await play(scope, theme.timelines.correct(refs, tile, ctx))
            const info = { group, groups, step, steps, glyph: item(ask.expected)?.glyph, groupDone }
            await Promise.all([play(scope, theme.timelines.progress(refs, info, ctx)), scope.wait(speech)])
            resolve({ mistakes: question.mistakes, solved: true })
          }

          for (const [id, tile] of ask.tiles) {
            offs.push(onTap(tile, () => void onAnswer(id, tile).catch(reject)))
          }
          scope.add(cleanup)
          restartIdle = () => {
            if (!locked && !over) armIdle()
          }
          const helped = ask.glowAfter === 0 && ask.tiles.get(ask.expected)
          if (helped) helped.dataset.hint = ''
          prompt.set({ visual: ask.visual, onRepeat: () => void speak(reprompt) })

          const opening = [...intro, ...(intro.length ? [{ text: ' ' }] : []), ...ask.prompt]
          const hasIntro = intro.length > 0
          intro = []
          open = true
          /** @type {Promise<unknown>} */
          let told = Promise.resolve()
          if (ahead) void onAnswer(ahead.id, ahead.tile).catch(reject)
          else if (ask.silent && !hasIntro) armIdle()
          else told = speak(opening)
          // With no voice the task is on the screen, and that takes a moment to see.
          Promise.all([told, scope.delay(LOCK_MS)]).then(
            () => {
              // After a mistake it is the end of the pause that counts.
              if (!over && question.mistakes === 0) ask.onReady?.(false)
            },
            () => {},
          )
        }),
      )
    },
  }
}

/** @typedef {ReturnType<typeof createSession>} Session */
