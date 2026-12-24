/**
 * Shared shapes of the lesson kit. Types only; nothing runs here.
 *
 * A lesson is a mechanic (what the child does) × a theme (how it looks and sounds)
 * × a content set (what is taught). Each of the three knows nothing about the other two.
 */

/** @typedef {import('../engine/i18n.js').Lang} Lang */
/** @typedef {import('../engine/i18n.js').Phrase} Phrase */
/** @typedef {import('../engine/i18n.js').Part} Part */
/** @typedef {string | number} ItemId */

/**
 * One thing to learn: a number, later a letter or a colour.
 * @typedef {object} ContentItem
 * @property {ItemId} id
 * @property {string} glyph what a tile shows
 * @property {Phrase} names how it is said
 * @property {number} [value] how many it stands for; needed by the `count` mechanic
 * @property {-1 | 1} [turn] the way a control goes for it: -1 to the left, 1 to the right; needed by `steer`
 */

/**
 * @typedef {object} Content
 * @property {string} id
 * @property {ContentItem[]} items in their natural order
 * @property {ItemId[][]} confusables groups that look or sound alike
 * @property {boolean} ordered the items have an order worth learning (needed by `sequence`)
 * @property {boolean} countable the items stand for quantities (needed by `count`)
 * @property {boolean} [long] more items than fit a board or a child's head at once (twenty numbers, later
 *   a hundred). Only a mechanic that is `long` too gets it (see `canTeach` in `pairing.js`), which keeps
 *   its recordings few: every set is recorded only in the sentences of its mechanics (`Mechanic.speaks`)
 */

/**
 * What a theme is told when the scene should move.
 * @typedef {object} ProgressInfo
 * @property {number} group stage in play, from 0
 * @property {number} groups how many stages the session has
 * @property {number} step answers given in this stage, from 1
 * @property {number} steps answers this stage needs
 * @property {string} [glyph] what was just answered
 * @property {boolean} groupDone this answer finished the stage
 */

/**
 * The services a theme or a mechanic may use. They are passed in, never imported,
 * so every part can be tested and swapped on its own.
 * @typedef {object} Services
 * @property {import('../engine/i18n.js').I18n} i18n
 * @property {import('../engine/voice.js').Voice} voice
 * @property {import('../engine/sfx.js').Sfx} sfx
 * @property {import('../engine/progress.js').Progress} progress
 * @property {import('../engine/rng.js').Rng} rng
 * @property {boolean} isTest
 * @property {number} speed above 1 in test mode
 * @property {import('../engine/tilt.js').Tilt} tilt how the device is held; decoration only, never an answer
 */

/**
 * A theme's handles on the scene it built: whatever its own timelines need.
 * @typedef {Record<string, any>} SceneRefs
 */

/**
 * The four moments every theme must animate, plus an optional entrance for a new stage
 * and an optional step back.
 * Each returns a GSAP timeline; the kit plays it and waits for it.
 * @typedef {object} Timelines
 * @property {(refs: SceneRefs, tile: HTMLElement, ctx: Services) => gsap.core.Timeline} correct
 * @property {(refs: SceneRefs, tile: HTMLElement, ctx: Services) => gsap.core.Timeline} wrong
 * @property {(refs: SceneRefs, info: ProgressInfo, ctx: Services) => gsap.core.Timeline} progress
 * @property {(refs: SceneRefs, ctx: Services) => gsap.core.Timeline} win
 * @property {(refs: SceneRefs, info: { group: number, groups: number, steps: number }, ctx: Services) => gsap.core.Timeline} [enter]
 * @property {(refs: SceneRefs, info: { group: number, groups: number, step: number, steps: number }, ctx: Services) => gsap.core.Timeline} [regress]
 *   the stage lost one step (a mechanic where a mistake costs one); `step` is how many are left
 * @property {(refs: SceneRefs, info: { side: 'ahead' | 'left' | 'right' }, ctx: Services) => gsap.core.Timeline} [approach]
 *   something comes up before a question (`session.approach`), straight ahead or at a side of the scene.
 *   `correct` and `wrong` must also work when nothing came up: most mechanics never call it
 * @property {(refs: SceneRefs, ctx: Services) => gsap.core.Timeline} [echo]
 *   the theme's character repeats what the voice just said; played while the echo is heard (see `Theme.echo`)
 */

/**
 * @typedef {object} Theme
 * @property {string} id also the CSS class `theme-<id>` on the stage, which skins the tiles
 * @property {string} cover our own markup for the menu card
 * @property {{ icon: string, collector: string }} countable the thing to count and where it goes (SVG)
 * @property {{ intro: Phrase, groupDone: Phrase, win: Phrase }} phrases
 * @property {(scene: HTMLElement, ctx: Services) => SceneRefs} build draws the scene once
 * @property {Timelines} timelines
 * @property {boolean} [backdrop] the scene also works as a whole screen with the board laid over it. With a
 *   mechanic whose `layout` is `'overlay'` the stage gets the class `stage--overlay`; with any other
 *   mechanic the scene has its usual part of the screen, so it must look right both ways
 * @property {{ rate: number, times?: number }} [echo] the scene has a character that repeats words in a
 *   funny voice: the same recording played `rate` times faster and higher, `times` times (default 2). Only
 *   an `ask` with `echo: true` gets it, so the rhythm of counting in other mechanics is never broken
 */

/**
 * Everything a mechanic gets to run one session.
 * @typedef {object} Game
 * @property {HTMLElement} board where the mechanic puts its tiles
 * @property {Content} content
 * @property {Theme} theme
 * @property {Record<string, any>} level the mechanic's defaults with the lesson's level on top
 * @property {import('./flow/round.js').Session} session
 * @property {Services} ctx
 * @property {import('../engine/scope.js').Scope} scope
 */

/**
 * @typedef {object} Mechanic
 * @property {string} id also the CSS class `mech-<id>` on the stage
 * @property {Record<string, any>} defaults level settings a lesson may override
 * @property {(content: Content) => boolean} supports can this mechanic teach this content?
 * @property {(game: Game) => Promise<void>} run plays the session to its end
 * @property {boolean} [long] it can teach a `long` content set: it shows a part of it at a time
 * @property {'overlay'} [layout] its board has no shape of its own and may lie over a scene that fills the
 *   screen. It happens only with a theme that is a `backdrop`; otherwise the board is where it always is
 * @property {string[]} [speaks] the phrases of `STRINGS` with a changing word that it says, the ones `ask`
 *   says by itself included (`wrongHint`, and `found` unless `announce` is `'name'` or false). Only these are
 *   recorded with the names of a content set it can teach. Without it every such phrase is
 * @property {(level: Record<string, any>, content: Content) => string[]} [check] what is wrong with a
 *   level's settings for this content (the defaults are already under them); empty when it can be played.
 *   The catalogue asks it for every level of every lesson, so a level that cannot work fails the tests
 *   instead of ending the moment a child opens it
 */

/**
 * A picture made of points that are joined in their order: a constellation, later a letter or a map.
 * One file per figure in `src/kit/figures/`; `npm run figure -- <id>` draws it and says what is wrong.
 * @typedef {object} Figure
 * @property {string} id same as the file name
 * @property {string} group what kind of thing it is (`forest`, `sea`, `home`, `tale`), for a level that
 *   wants figures of one kind
 * @property {Phrase} names what the voice calls out when the figure is finished: one whole sentence
 *   ("Лисиця!"), recorded as it is
 * @property {[number, number][]} points where the points are, in the order they are joined, on a field of
 *   100 × 100 with x to the right and y down. The lines must not cross
 * @property {boolean} closed the last point is joined to the first
 * @property {string} art SVG markup of the finished picture. It fills the whole field, and the points
 *   lie on its outline
 */

/**
 * @typedef {object} LessonConfig
 * @property {string} id same as the file name
 * @property {string} topic menu section it belongs to
 * @property {number} [order] place inside the section, smaller first
 * @property {Phrase} title
 * @property {string} mechanic
 * @property {string} theme
 * @property {string} content
 * @property {LevelConfig[]} levels from easiest to hardest, at least one
 * @property {(game: Game) => Promise<void>} [mount] replaces the mechanic for a one-off lesson
 */

/**
 * One level as a lesson file writes it: what it changes in the mechanic, and a `note` that tells
 * a parent what the level is. `note` is a reserved name; a mechanic never gets it.
 * @typedef {{ note: Phrase } & Record<string, any>} LevelConfig
 */

/**
 * A lesson as the app uses it: `levels` hold only the mechanic's settings, the notes stand beside them.
 * @typedef {Readonly<Omit<LessonConfig, 'levels'> & { levels: readonly Readonly<Record<string, any>>[], levelNotes: readonly Phrase[] }>} Lesson
 */

/**
 * @typedef {object} Topic
 * @property {string} id
 * @property {keyof typeof import('../strings.js').STRINGS} title
 * @property {string} icon SVG
 */

export {}
