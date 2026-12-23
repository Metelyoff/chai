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

/**
 * @typedef {object} Ask
 * @property {ItemId} expected
 * @property {Map<ItemId, HTMLElement>} tiles the answers on the board that can be tapped now
 * @property {Part[]} prompt what to say
 * @property {Part[]} [reprompt] what to say on a repeat (default: the prompt)
 * @property {string} [visual] shown next to the speaker when the device cannot speak
 * @property {boolean} [silent] do not say the prompt now (it was said for the whole stage)
 * @property {boolean} [announce] name the answer when it is found (default true)
 * @property {(got: ItemId, mistakes: number) => Part[]} [hint] what to say after a mistake
 * @property {() => void} [onCorrect] replaces the usual "right" sound, and runs before the scene moves
 * @property {(mistakes: number) => void | Promise<void>} [onMistake] extra help from the mechanic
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
  /** Said once, in front of the first task. @type {Part[]} */
  let intro = []
  /** Starts the silence of the question in play over. */
  let restartIdle = () => {}

  const lang = () => ctx.i18n.lang

  /** @param {ItemId} id */
  const item = (id) => content.items.find((entry) => String(entry.id) === String(id))

  /** The name of an item as a piece of a spoken phrase. @param {ItemId} id @returns {Part} */
  function itemPart(id) {
    return { key: `${content.id}-${id}`, text: item(id)?.names[lang()] ?? String(id) }
  }

  /** @param {Part[]} parts @returns {Promise<boolean>} */
  const say = (parts) => ctx.voice.say(lang(), parts)

  return {
    itemPart,

    /** Wrong answers in the whole session. */
    get mistakes() {
      return mistakes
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
      intro = ctx.i18n.phraseParts(`${theme.id}-intro`, theme.phrases.intro)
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
     * Ask one question and resolve when it was answered right.
     * @param {Ask} ask
     * @returns {Promise<{ mistakes: number }>}
     */
    ask(ask) {
      return scope.wait(
        new Promise((resolve, reject) => {
          const question = createQuestion(ask.expected)
          const reprompt = ask.reprompt ?? ask.prompt
          let locked = false
          let repeats = 0
          let cancelIdle = () => {}
          /** @type {(() => void)[]} */
          const offs = []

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
              if (!question.solved) armIdle()
              return spoken
            })
          }

          function cleanup() {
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
            if (verdict.first) ctx.progress.recordAnswer(lang(), content.id, ask.expected, id)

            if (!verdict.correct) {
              mistakes += 1
              locked = true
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
              locked = false
              return
            }

            locked = true
            cleanup()
            if (ask.onCorrect) ask.onCorrect()
            else ctx.sfx.play('correct')
            const groupDone = step >= steps
            // Naming what was found ties the symbol to the word once more.
            let speech = ask.announce === false ? Promise.resolve(false) : say([itemPart(ask.expected)])
            if (groupDone && group < groups - 1) {
              const praise = ctx.i18n.list('praise')
              speech = speech.then(() =>
                say([
                  ...ctx.i18n.phraseParts(`${theme.id}-groupDone`, theme.phrases.groupDone),
                  { text: ' ' },
                  ...ctx.i18n.parts('praise', {}, ctx.rng.int(praise.length)),
                ]),
              )
            }
            await play(scope, theme.timelines.correct(refs, tile, ctx))
            const info = { group, groups, step, steps, glyph: item(ask.expected)?.glyph, groupDone }
            await Promise.all([play(scope, theme.timelines.progress(refs, info, ctx)), scope.wait(speech)])
            resolve({ mistakes: question.mistakes })
          }

          for (const [id, tile] of ask.tiles) {
            offs.push(onTap(tile, () => void onAnswer(id, tile).catch(reject)))
          }
          scope.add(cleanup)
          restartIdle = () => {
            if (!locked && !question.solved) armIdle()
          }
          prompt.set({ visual: ask.visual, onRepeat: () => void speak(reprompt) })

          const opening = [...intro, ...(intro.length ? [{ text: ' ' }] : []), ...ask.prompt]
          const hasIntro = intro.length > 0
          intro = []
          if (ask.silent && !hasIntro) armIdle()
          else speak(opening)
        }),
      )
    },
  }
}

/** @typedef {ReturnType<typeof createSession>} Session */
