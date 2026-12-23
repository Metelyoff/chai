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
 */

/**
 * @typedef {object} Content
 * @property {string} id
 * @property {ContentItem[]} items in their natural order
 * @property {ItemId[][]} confusables groups that look or sound alike
 * @property {boolean} ordered the items have an order worth learning (needed by `sequence`)
 * @property {boolean} countable the items stand for quantities (needed by `count`)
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
 */

/**
 * @typedef {object} Theme
 * @property {string} id also the CSS class `theme-<id>` on the stage, which skins the tiles
 * @property {string} cover our own markup for the menu card
 * @property {{ icon: string, collector: string }} countable the thing to count and where it goes (SVG)
 * @property {{ intro: Phrase, groupDone: Phrase, win: Phrase }} phrases
 * @property {(scene: HTMLElement, ctx: Services) => SceneRefs} build draws the scene once
 * @property {Timelines} timelines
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
