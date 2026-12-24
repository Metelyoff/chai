import homeIcon from '~icons/fluent-emoji-flat/house'
import gsap from 'gsap'
import { ZZFX } from 'zzfx'
import { showMenu } from '../app/menu.js'
import { canTeach } from '../kit/pairing.js'
import { runLesson } from '../kit/run-lesson.js'
import { STRINGS } from '../strings.js'
import { installAudioUnlock } from './audio-unlock.js'
import { createClipPlayer } from './clip-player.js'
import { h, icon, installGuards, onTap } from './dom.js'
import { createI18n, detectLang, isLang } from './i18n.js'
import { STORAGE_KEY, createProgress } from './progress.js'
import { createUpdater } from './pwa.js'
import { clampLevel, contents, lessons, mechanics, problems, themes } from './registry.js'
import { createRng } from './rng.js'
import { createRouter } from './router.js'
import { createSfx } from './sfx.js'
import { createTilt } from './tilt.js'
import { createVoice } from './voice.js'

// Recordings in src/assets/audio/<lang>/<id>.mp3 (one per sentence, see sentences.js) are found at
// build time, take priority over the synthesiser, and end up in the offline cache with everything else.
const clipFiles = /** @type {Record<string, string>} */ (
  import.meta.glob('../assets/audio/*/*.mp3', { eager: true, query: '?url', import: 'default' })
)

/** A storage that never throws, for browsers that forbid localStorage. */
function safeStorage() {
  try {
    const probe = '__chai__'
    localStorage.setItem(probe, '1')
    localStorage.removeItem(probe)
    return localStorage
  } catch {
    /** @type {Map<string, string>} */
    const memory = new Map()
    return {
      getItem: (/** @type {string} */ key) => memory.get(key) ?? null,
      setItem: (/** @type {string} */ key, /** @type {string} */ value) => void memory.set(key, value),
      removeItem: (/** @type {string} */ key) => void memory.delete(key),
    }
  }
}

/**
 * Test mode: every recording ends the moment it starts, and only its address is noted.
 * @param {(url: string) => void} note
 * @returns {import('./clip-player.js').ClipPlayer}
 */
const silentPlayer = (note) => ({
  load: async (url) => ({
    seconds: 0,
    start(onEnd) {
      note(url)
      onEnd()
      return () => {}
    },
  }),
})

/**
 * Start the app: create the services, wire the routes, show the first screen.
 * @param {HTMLElement} root
 */
export function startApp(root) {
  const params = new URLSearchParams(location.search)
  // ?test=1 exposes the expected answer to the tests and speeds everything up; ?speed=1 keeps real time.
  const isTest = params.has('test')
  const speed = isTest ? Number(params.get('speed')) || 20 : 1
  gsap.globalTimeline.timeScale(speed)

  if (problems.length > 0) console.error(`Catalogue problems:\n${problems.join('\n')}`)

  // ?level={"figures":["fish"]} lays settings over the level of a showcase combination (#/dev/…):
  // a way to try what a level could be before it is written into a lesson, and to pin one in a test.
  /** @type {Record<string, any>} */
  let tweak = {}
  try {
    const parsed = JSON.parse(params.get('level') ?? '{}')
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) tweak = parsed
  } catch {
    console.error('?level= is not JSON')
  }

  const progress = createProgress(safeStorage())
  // Another tab of the app (or the installed app beside a browser tab) has saved something:
  // read it, or the next save here would write an old copy over it.
  window.addEventListener('storage', (event) => {
    if (event.key === null || event.key === STORAGE_KEY) progress.reload()
  })
  const saved = progress.settings().lang
  const i18n = createI18n({
    strings: STRINGS,
    initial: isLang(saved) ? saved : detectLang(navigator.languages ?? [navigator.language]),
  })
  const soundOn = () => progress.settings().sound
  // The tests read what was said from a pretend synthesiser; ?test=1&clips=1 brings the recordings back.
  const clips =
    isTest && params.get('clips') !== '1'
      ? {}
      : Object.fromEntries(
          Object.entries(clipFiles).map(([path, url]) => [path.split('/').slice(-2).join('/').replace(/\.mp3$/, ''), url]),
        )
  /** Recordings "played" in test mode, as "<lang>/<id>". @type {string[]} */
  const played = []
  const player = isTest
    ? silentPlayer((url) => played.push(Object.keys(clips).find((id) => clips[id] === url) ?? url))
    : createClipPlayer({ context: /** @type {AudioContext} */ (ZZFX.audioContext) })
  const voice = createVoice({
    synth: window.speechSynthesis,
    Utterance: window.SpeechSynthesisUtterance,
    enabled: soundOn,
    clips,
    player,
    speed,
  })
  voice.watch()
  const sfx = createSfx({ enabled: soundOn })
  const tilt = createTilt({ enabled: () => progress.settings().tilt, still: isTest })
  // ?tilt=x,y holds the picture at a lean (each from -1 to 1): for screenshots and tests of the depth.
  const held = params.get('tilt')?.split(',').map(Number) ?? []
  if (held.length === 2 && held.every(Number.isFinite)) tilt.set(held[0], held[1])

  /** @type {import('../kit/types.js').Services} */
  const ctx = { i18n, voice, sfx, progress, rng: createRng(), isTest, speed, tilt }

  installGuards()
  installAudioUnlock({ sfx, voice })
  const updater = createUpdater({ enabled: !isTest && import.meta.env.PROD })

  /** @param {unknown} error */
  function showOops(error) {
    console.error(error)
    const home = h('button', { class: 'hud-btn', attrs: { type: 'button', 'aria-label': i18n.t('home') } }, icon(homeIcon))
    onTap(home, () => {
      location.hash = '/'
      location.reload()
    })
    root.replaceChildren(h('div', { class: 'oops' }, h('p', { text: i18n.t('oops') }), home))
  }

  /**
   * @param {{ lessonId?: string, mechanicId: string, themeId: string, contentId: string, levelIndex?: number, back: string }} what
   * @returns {(() => void) | void}
   */
  function openLesson({ lessonId, mechanicId, themeId, contentId, levelIndex, back }) {
    const lesson = lessonId ? lessons.get(lessonId) : undefined
    const mechanic = mechanics.get(mechanicId)
    const theme = themes.get(themeId)
    const content = contents.get(contentId)
    if (!theme || !content || (!mechanic && !lesson?.mount)) return router.go(back)
    // An address typed by hand may pair a mechanic with a content set it cannot teach (twenty tiles
    // in a grid made for four, sentences nobody recorded): the showcase never links there.
    if (mechanic && !canTeach(mechanic, content)) return router.go(back)

    // Levels for a showcase combination come from a lesson with the same mechanic and content.
    const levels =
      lesson?.levels ??
      [...lessons.values()].find((entry) => entry.mechanic === mechanicId && entry.content === contentId)?.levels ?? [{}]
    const savedLevel = lesson ? progress.lesson(i18n.lang, lesson.id).level : 0
    const index = clampLevel(levels, levelIndex ?? savedLevel)

    return runLesson(root, {
      lesson,
      mechanic,
      theme,
      content,
      level: lesson ? levels[index] : { ...levels[index], ...tweak },
      levelIndex: index,
      ctx,
      onHome: () => router.back(back),
      onAgain: () => router.go(router.path()),
      onError: showOops,
    })
  }

  /** @type {[RegExp, import('./router.js').Enter][]} */
  const routes = [
    [
      /^\/$/,
      () => {
        const leave = showMenu(root, { ctx, router })
        updater.setSafe(true)
        return () => {
          updater.setSafe(false)
          leave()
        }
      },
    ],
    [
      // The level in the address is for tests and for the showcase; the menu opens the saved level.
      /^\/lesson\/([a-z0-9-]+)(?:\/(\d+))?$/,
      (match) => {
        const lesson = lessons.get(match[1])
        if (!lesson) return router.go('/')
        return openLesson({
          lessonId: lesson.id,
          mechanicId: lesson.mechanic,
          themeId: lesson.theme,
          contentId: lesson.content,
          levelIndex: match[2] === undefined ? undefined : Number(match[2]),
          back: '/',
        })
      },
    ],
  ]

  /**
   * A development screen, loaded only when it is opened.
   * @param {() => Promise<(root: HTMLElement) => () => void>} load
   */
  const lazyScreen = (load) => () => {
    let cancelled = false
    /** @type {(() => void) | undefined} */
    let leave
    load().then((show) => {
      if (!cancelled) leave = show(root)
    })
    return () => {
      cancelled = true
      leave?.()
    }
  }

  // The showcase lists every mechanic × theme × content; it is left out of the published build.
  if (import.meta.env.DEV || isTest) {
    routes.push(
      [
        /^\/dev$/,
        lazyScreen(() => import('../app/dev-showcase.js').then((module) => module.showShowcase)),
      ],
      [
        /^\/dev\/figures$/,
        lazyScreen(() => import('../app/dev-figures.js').then((module) => module.showFigures)),
      ],
      [
        /^\/dev\/([a-z0-9-]+)\/([a-z0-9-]+)\/([a-z0-9-]+)\/(\d+)$/,
        (match) =>
          openLesson({
            mechanicId: match[1],
            themeId: match[2],
            contentId: match[3],
            levelIndex: Number(match[4]),
            back: '/dev',
          }),
      ],
    )
  }

  // Listening to the recordings is for the developer's machine only.
  if (import.meta.env.DEV) {
    routes.push([/^\/dev\/voice$/, lazyScreen(() => import('../app/dev-voice.js').then((module) => module.showVoiceBoard))])
  }

  const router = createRouter({ routes, onError: showOops })

  if (isTest) {
    Object.assign(window, {
      __chai: {
        lessons: [...lessons.values()].map((lesson) => ({ id: lesson.id, levels: lesson.levels.length })),
        problems,
        played,
      },
    })
  }

  router.start()
}
