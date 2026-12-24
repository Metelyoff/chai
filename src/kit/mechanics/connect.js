import { h } from '../../engine/dom.js'
import { gsap, play } from '../anim.js'
import { figures, figuresOf } from '../figures.js'
import { frameView, frames, place, viewOf } from '../flow/frames.js'
import { createAlbum } from '../ui/album.js'
import { createTile } from '../ui/tile.js'

/** @typedef {import('../types.js').ItemId} ItemId */
/** @typedef {import('../types.js').ContentItem} ContentItem */
/** @typedef {import('../types.js').Figure} Figure */
/** @typedef {import('../types.js').Services} Services */
/** @typedef {import('../../engine/scope.js').Scope} Scope */
/** @typedef {import('../flow/frames.js').Point} Point */
/** @typedef {import('../flow/frames.js').Box} Box */
/** @typedef {import('../flow/frames.js').View} View */
/** @typedef {{ x: number, y: number }} Place where something is on the board, in px from its middle */

/** The collection the finished figures are kept in (`progress.collect`). */
const SET = 'figures'
/** Two opposite corners of the field every figure is drawn on. @type {Point[]} */
const FIELD = [
  [0, 0],
  [100, 100],
]
/** The camera's flight from one frame to the next, in seconds: slow enough to follow, too short to wait for. */
const FLIGHT = 0.7
/** A ray reaches its star in this long. */
const RAY = 0.3
/** The stars of a frame come out in this long each, one a little after the other. */
const ARRIVE = 0.35
/** The picture shows in this long. */
const REVEAL = 0.6
/** A figure makes way for the next one in this long. */
const LEAVE = 0.3
/** A finished figure is there to look at for this long before the next one comes, in ms. */
const LOOK_MS = 1200
/** The album with the figures of this session in it is there to look at for this long, in ms. */
const ALBUM_MS = 1500
/** At the start the album with what was found before stays for this long once the scene is in, in ms. */
const ALBUM_OPEN_MS = 1000
/** The picture under the stars gets clearer or fainter in this long. */
const GLIMPSE = 0.5
/** How far the camera leans toward a star at the edge of the board (see `Tilt.sway`), and for how long. */
const LEAN = 0.3
const SWAY = 0.9
/** How long a ray is before it is stretched between its stars, in px. */
const LINE = 100

/** Has the person asked the device for less motion? Then the camera cuts instead of flying. */
const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * The figures a level means.
 * @param {string[] | { group?: string, min?: number, max?: number } | undefined} wanted ids, or what
 *   `figuresOf` takes; an id nobody has is skipped
 * @returns {Figure[]}
 */
export function wantedFigures(wanted) {
  if (Array.isArray(wanted)) return wanted.flatMap((id) => figures.get(id) ?? [])
  return figuresOf(wanted)
}

/**
 * The figures of one session: those not found yet first, then the ones found least often, and among
 * equals by chance, so two sessions are not the same.
 * @param {Figure[]} candidates
 * @param {object} options
 * @param {number} options.room how many stars the content can fill; a bigger figure is left out
 * @param {number} options.pick how many figures a session has
 * @param {Record<string, number>} options.found how many times each figure was found (`progress.collection`)
 * @param {(list: readonly Figure[]) => Figure[]} options.shuffle the chance: a shuffled copy
 * @returns {Figure[]}
 */
export function chooseFigures(candidates, { room, pick, found, shuffle }) {
  return shuffle(candidates.filter((figure) => figure.points.length <= room))
    .sort((a, b) => (found[a.id] ?? 0) - (found[b.id] ?? 0))
    .slice(0, pick)
}

/** Where the row starts: at the item `from`, or at the first one when there is no such item. */
function startOf(/** @type {ContentItem[]} */ items, /** @type {ItemId} */ from) {
  return Math.max(0, items.findIndex((item) => String(item.id) === String(from)))
}

/**
 * How many stars the content can fill, from the item `from` on.
 * @param {ContentItem[]} items the content, in its order
 * @param {ItemId} from
 */
export function roomFrom(items, from) {
  return items.length - startOf(items, from)
}

/**
 * Which item stands on which star, and which of them the voice names before the tap.
 * @param {ContentItem[]} items the content, in its order
 * @param {{ from: ItemId, nameFrom?: ItemId | null }} level
 * @param {number} count how many stars the figure has
 * @returns {{ item: ContentItem, named: boolean }[]}
 */
export function starRow(items, { from, nameFrom = null }, count) {
  const start = startOf(items, from)
  const named = nameFrom === null ? -1 : items.findIndex((item) => String(item.id) === String(nameFrom))
  return items
    .slice(start, start + count)
    .map((item, index) => ({ item, named: named >= 0 && start + index >= named }))
}

/**
 * The note of a star: one step up the scale for every star, so a figure climbs to its end. The
 * scale goes on for any number of steps (`noteFrequency` in the sounds).
 * @param {number} index of the star, from 0
 * @returns {number} for `sfx.note`, from 1
 */
export function noteFor(index) {
  return index + 1
}

/**
 * How much of the picture shows under the stars while they are joined: nothing for the first third
 * of them, so the beginning is a riddle, then more with every star, slowly at first. The animal
 * comes out of the dark instead of dropping in at the end.
 * @param {number} lit how many stars are lit
 * @param {number} count how many the figure has
 * @param {number} most the opacity when the last star is lit (the level's `glimpse`)
 * @returns {number} an opacity
 */
export function glimpseAt(lit, count, most) {
  if (count <= 0 || most <= 0) return 0
  const part = Math.min(1, Math.max(0, (lit / count - 1 / 3) / (2 / 3)))
  return most * part ** 2
}

/**
 * A ray from one place to another: where it starts, how long it is and which way it points, in
 * degrees clockwise from "to the right" (the way CSS turns things).
 * @param {Place} from
 * @param {Place} to
 */
export function rayBetween(from, to) {
  const [dx, dy] = [to.x - from.x, to.y - from.y]
  return { x: from.x, y: from.y, length: Math.hypot(dx, dy), angle: (Math.atan2(dy, dx) * 180) / Math.PI }
}

/**
 * What the camera shows when `lit` stars are lit: the next frame of the stars that are left, as
 * large as the box allows, or the whole field when none is left. Ask again when a frame is used up
 * and when the box changes: the cut is made for the box of that moment, so the star that is due is
 * always in it.
 * @param {Point[]} points of the figure, in the order they are joined
 * @param {number} lit how many of them are done
 * @param {Box} box the board
 * @param {number} star the size of a star, in px
 * @param {{ max?: number }} [options] as for `frames`
 * @returns {{ view: View, until: number }} the stars before the index `until` are on show
 */
export function shot(points, lit, box, star, options) {
  const run = frames(points, [box], star, { ...options, from: lit })[0]
  if (!run) return { view: viewOf(FIELD, box, star), until: points.length }
  return { view: frameView(points, run, box, star), until: run[run.length - 1] + 1 }
}

/**
 * The camera on its way from one view to another.
 * @param {View} from
 * @param {View} to
 * @param {number} t 0 at the start, 1 at the end
 * @returns {View}
 */
export function blend(from, to, t) {
  return {
    k: from.k + (to.k - from.k) * t,
    cx: from.cx + (to.cx - from.cx) * t,
    cy: from.cy + (to.cy - from.cy) * t,
  }
}

/**
 * How the camera leans toward a place on the board: nothing in the middle, `LEAN` at an edge.
 * @param {Place} at
 * @param {Box} box
 * @returns {{ x: number, y: number }} for `Tilt.sway`
 */
export function leanToward(at, box) {
  const part = (/** @type {number} */ value, /** @type {number} */ size) =>
    size > 0 ? LEAN * Math.max(-1, Math.min(1, (2 * value) / size)) : 0
  return { x: part(at.x, box.width), y: part(at.y, box.height) }
}

/**
 * What moves an element every tick of a flight. `gsap.set` builds a tween for each call, and a
 * flight would build thousands of them; these write straight into the transform.
 * @param {Element} element
 * @param {Record<string, string>} units a transform property → its unit ('' for none)
 * @returns {(values: Record<string, number>) => void}
 */
function mover(element, units) {
  const setters = Object.entries(units).map(
    ([property, unit]) => /** @type {const} */ ([property, gsap.quickSetter(element, property, unit)]),
  )
  return (values) => {
    for (const [property, set] of setters) set(values[property])
  }
}

/**
 * A figure as it is drawn: its picture and, over it, the rays between its points. One part for a
 * figure that is being joined (`ray` after every star, `reveal` at the end) and for one that was
 * found long ago (`finish`), at any size: `show` lays it out for a view.
 *
 * The element is a point without a size; put it where the middle of the board is. Nothing in it can
 * be tapped, and a screen reader does not see it: the voice says what the figure is.
 *
 * @param {Figure} figure
 */
export function createDrawing(figure) {
  const points = figure.points
  const art = h('div', { class: 'sky__art', html: figure.art })
  const moveArt = mover(art, { x: 'px', y: 'px', scale: '' })
  const element = h('div', { class: 'sky__figure', attrs: { 'aria-hidden': 'true' } }, art)
  /** Ray `i` runs from point `i` to the next one; the last ray of a closed figure runs back to the first point. */
  const count = figure.closed ? points.length : points.length - 1
  /** The rays drawn so far, by the point they start at. @type {Map<number, (values: Record<string, number>) => void>} */
  const rays = new Map()
  /** @type {View | undefined} */
  let view
  /** The size of the picture as it is laid out, in px. */
  let size = -1

  /** @param {number} index @param {(values: Record<string, number>) => void} move */
  function lay(index, move) {
    if (!view) return
    const ray = rayBetween(place(points[index], view), place(points[(index + 1) % points.length], view))
    move({ x: ray.x, y: ray.y, rotation: ray.angle, scaleX: ray.length / LINE })
  }

  /**
   * Draw the ray from point `index` to the next one. It grows from its start; a ray that is there
   * already is left alone.
   * @param {number} index
   * @returns {gsap.core.Timeline}
   */
  function ray(index) {
    const timeline = gsap.timeline()
    if (index < 0 || index >= count || rays.has(index)) return timeline
    const beam = h('span', { class: 'sky__beam' })
    // The line has the length and the angle, and the camera changes them; the beam inside only grows.
    const line = h('span', { class: 'sky__line', style: { width: `${LINE}px` } }, beam)
    const move = mover(line, { x: 'px', y: 'px', rotation: 'deg', scaleX: '' })
    rays.set(index, move)
    element.append(line)
    lay(index, move)
    return timeline.fromTo(beam, { scaleX: 0 }, { scaleX: 1, duration: RAY, ease: 'power2.out' })
  }

  /** The picture shows under the rays. @returns {gsap.core.Timeline} */
  function reveal() {
    return gsap.timeline().to(art, { autoAlpha: 1, duration: REVEAL, ease: 'power1.out', overwrite: true })
  }

  return {
    element,
    ray,
    reveal,

    /**
     * The picture shows through a little, before the figure is joined.
     * @param {number} amount an opacity; 0 hides it
     * @returns {gsap.core.Timeline}
     */
    glimpse(amount) {
      return gsap.timeline().to(art, { autoAlpha: amount, duration: GLIMPSE, ease: 'power1.out', overwrite: true })
    },

    /**
     * Lay the drawing out.
     * @param {View} next what is shown now
     * @param {View} [rest] the view the finished figure rests in, when that is another one: the picture
     *   gets its size from it, so that it is sharp where it is looked at and only scaled on the way there
     */
    show(next, rest = next) {
      view = next
      if (100 * rest.k !== size) {
        size = 100 * rest.k
        art.style.width = art.style.height = `${size}px`
      }
      const corner = place([0, 0], view)
      moveArt({ x: corner.x, y: corner.y, scale: rest.k > 0 ? view.k / rest.k : 0 })
      for (const [index, move] of rays) lay(index, move)
    },

    /** All of it at once: every ray and the picture. For a figure that was found before. */
    finish() {
      for (let index = 0; index < count; index++) ray(index).progress(1)
      reveal().progress(1)
    },
  }
}

/**
 * The board of one figure: its stars over its drawing, and the camera. The stars keep their size in
 * px, so a figure rarely fits whole: the camera shows a frame of it as large as the board allows,
 * flies to the next frame when this one is lit, and out to the whole figure at the end.
 *
 * @param {Figure} figure
 * @param {{ item: ContentItem }[]} stars what stands on each point, in order
 * @param {{ ctx: Services, scope: Scope, glimpse: number }} deps `glimpse`: see the level settings
 */
function createSky(figure, stars, { ctx, scope, glimpse }) {
  const points = figure.points
  const drawing = createDrawing(figure)
  /** Every star that is not lit yet, for `session.ask`. @type {Map<ItemId, HTMLElement>} */
  const tiles = new Map()
  const spots = stars.map(({ item }) => {
    const tile = createTile(item)
    // A point of a drawing: once it is done it is a mark on the picture, and a theme may dress it so.
    tile.dataset.point = ''
    tiles.set(item.id, tile)
    // The mechanic moves the spot; the tile inside is the theme's to pop and wobble.
    return h('div', { class: 'sky__spot', data: { later: '' } }, tile)
  })
  const moves = spots.map((spot) => mover(spot, { x: 'px', y: 'px' }))
  const element = h('div', { class: 'sky', data: { figure: figure.id } }, drawing.element, ...spots)

  /** The board and a star as they were measured last. @type {Box} */
  let box = { width: 0, height: 0 }
  let star = 0
  /** The view of the whole field, where the finished figure rests. */
  let rest = viewOf(FIELD, box, star)
  /** The stars have come out (`enter`). */
  let out = false
  /** How many stars are lit; the next one to tap has this index. */
  let lit = 0
  /** The stars before this index are on show: the lit ones and the frame in play. */
  let until = 0
  /** Where the camera flies from and to, and how far it has come, from 0 to 1. */
  const camera = { from: rest, to: rest, at: 1 }
  /** The flight in the air, or the last one. @type {gsap.core.Timeline | undefined} */
  let flight
  /** The end of the figure, once it began: the last ray, the way out and the picture. @type {Promise<void> | undefined} */
  let ending
  /** Everything that moves by itself, to stop it when the figure or the lesson is left. @type {gsap.core.Timeline[]} */
  const moving = []

  /** @param {gsap.core.Timeline} timeline */
  function keep(timeline) {
    moving.push(timeline)
    return timeline
  }

  const now = () => blend(camera.from, camera.to, camera.at)

  /**
   * Put everything where the camera shows it. A star that is not on show yet waits in the middle of
   * the board: out of sight it must not stick out of the screen either, where anything that measures
   * the buttons of a lesson would find it.
   */
  function render() {
    const view = now()
    drawing.show(view, rest)
    moves.forEach((move, index) => move(index < until ? place(points[index], view) : { x: 0, y: 0 }))
  }

  /** Stars of later frames are not on show, and so cannot be tapped. */
  function mark() {
    spots.forEach((spot, index) => spot.toggleAttribute('data-later', !out || index >= until))
  }

  /** The frame for the stars that are left, in the board as it is now. */
  function cut() {
    const next = shot(points, lit, box, star)
    until = next.until
    return next.view
  }

  /** @returns {boolean} the board or the star changed size */
  function measure() {
    const [width, height] = [element.clientWidth, element.clientHeight]
    const size = /** @type {HTMLElement | null} */ (spots[0]?.firstElementChild)?.offsetWidth ?? 0
    if (width === box.width && height === box.height && size === star) return false
    box = { width, height }
    star = size
    rest = viewOf(FIELD, box, star)
    return true
  }

  /** Lay everything out at once: the frame is cut again for the board as it is now. */
  function snap() {
    // A flight in the air lands first, so that nothing of it moves the stars afterwards.
    flight?.progress(1)
    camera.from = camera.to = cut()
    camera.at = 1
    mark()
    render()
  }

  /**
   * Stars come on show one after the other. They only fade in: a star is a button from the moment it
   * is there, and a button that grows has no size to rely on.
   * @param {HTMLElement[]} fresh there may be none
   * @param {number} [delay]
   */
  function arrive(fresh, delay = 0) {
    const timeline = gsap.timeline()
    if (fresh.length === 0) return timeline
    return timeline.fromTo(fresh, { opacity: 0 }, { opacity: 1, duration: ARRIVE, ease: 'power1.out', stagger: 0.06 }, delay)
  }

  /** The camera goes to the next frame, or out to the whole field, and the stars of that frame come out. */
  function fly() {
    const shown = until
    const to = cut()
    mark()
    camera.from = now()
    camera.to = to
    camera.at = 0
    const still = calm()
    const timeline = arrive(spots.slice(shown, until), still ? 0 : FLIGHT * 0.3)
    if (still) camera.at = 1
    // A flight that is still in the air hands over to this one where it is.
    else timeline.to(camera, { at: 1, duration: FLIGHT, ease: 'power2.inOut', onUpdate: render, overwrite: true }, 0)
    // The new stars leave the middle of the board for their places at once, not a tick later.
    render()
    flight = keep(timeline)
  }

  /** The last star is lit: the figure closes, the camera flies out and the picture shows. */
  function finish() {
    const timeline = gsap.timeline()
    let at = RAY * 0.7
    if (figure.closed) {
      timeline.add(drawing.ray(points.length - 1), at)
      at += RAY * 0.8
    }
    // The flight starts from wherever the camera is by then, and has to stay on its own to be landed early.
    timeline.call(fly, undefined, at)
    // From here on the stars are the joints of a picture (CSS makes them smaller still).
    timeline.call(() => void (element.dataset.joined = ''), undefined, at)
    timeline.add(drawing.reveal(), at + FLIGHT * 0.45)
    ending = play(scope, timeline)
    // Nobody waits for it yet; leaving the lesson now must not look like an error.
    ending.catch(() => {})
  }

  const watcher = new ResizeObserver(() => {
    if (measure()) snap()
  })
  const stop = scope.add(() => {
    watcher.disconnect()
    for (const timeline of moving) timeline.kill()
  })

  return {
    element,
    tiles,

    /** Call once the element is on the board: measures it and lays the figure out. The stars stay out of sight. */
    open() {
      measure()
      snap()
      watcher.observe(element)
    },

    /** The stars of the first frame come out. */
    enter() {
      out = true
      mark()
      keep(arrive(spots.slice(0, until)))
    },

    /**
     * The star that was due is tapped: it is lit, a ray grows to it from the star before, and the
     * camera leans toward it and goes on when its frame is used up.
     * @param {number} index
     */
    light(index) {
      const tile = /** @type {HTMLElement} */ (spots[index].firstElementChild)
      tile.dataset.done = ''
      // A mark on the picture now, not an answer: out of the way of a keyboard and a screen reader.
      tile.setAttribute('aria-disabled', 'true')
      tile.tabIndex = -1
      lit = index + 1
      keep(drawing.ray(index - 1))
      keep(ctx.tilt.sway({ ...leanToward(place(points[index], now()), box), duration: SWAY }))
      if (lit >= points.length) return finish()
      keep(drawing.glimpse(glimpseAt(lit, points.length, glimpse)))
      if (lit >= until) fly()
    },

    /** Resolves when the finished figure is there to look at. */
    finished() {
      return ending ?? Promise.resolve()
    },

    /** Make way for the next figure. Resolves when this one is gone and nothing of it runs any more. */
    async leave() {
      await play(scope, gsap.timeline().to(element, { opacity: 0, duration: LEAVE, ease: 'power1.in' }))
      stop()
      element.remove()
    },
  }
}

/**
 * "Join the stars": the points of a figure are stars with the items on them, and the child taps them
 * in their order. Every star keeps its place, so only the order is asked. A ray joins each star to
 * the one before, and the finished figure turns into its picture and is kept (`progress.collect`).
 *
 * Level settings:
 * - `figures`   which figures may come: a list of ids, or `{ group, min, max }` (`min` and `max` count
 *               points). A figure with more points than the content has items from `from` on is left out
 * - `pick`      how many of them a session has; each is a stage. Figures not found yet come first
 * - `from`      the id of the item on the first star
 * - `nameFrom`  from this item id on the voice says which item is next before every tap ("Тепер
 *               одинадцять."), for items the child is only learning. `null`: only silence brings a nudge
 * - `glimpse`   how much of the picture shows under the stars by the time the last one is due, from 0
 *               to 1. It comes out of the dark little by little (`glimpseAt`); 0 keeps it for the end,
 *               1 is a picture to trace
 * - `album`     the figures of the album that is shown while the session begins and when it ends, with
 *               the found ones as pictures: `true` for every figure there is, or what `figures` takes
 *               for some of them, or `false` for no album
 *
 * A star always sounds the note of its place, so a figure climbs the scale. A child who knows the row
 * may tap faster than the rays grow: his taps are kept and played in turn.
 *
 * @type {import('../types.js').Mechanic}
 */
export default {
  id: 'connect',
  long: true,
  layout: 'overlay',
  speaks: ['nextIs', 'wrongHint'],
  defaults: { figures: { max: 10 }, pick: 2, from: 1, nameFrom: null, glimpse: 0.2, album: true },
  supports: (content) => content.ordered,

  check(level, content) {
    const room = roomFrom(content.items, level.from)
    const fitting = wantedFigures(level.figures).filter((figure) => figure.points.length <= room)
    if (fitting.length === 0) return [`no figure fits: there are ${room} items to put on stars from "${level.from}" on`]
    if (fitting.length < level.pick) return [`asks for ${level.pick} figures, and only ${fitting.length} fit`]
    return []
  },

  async run({ board, content, level, session, ctx, scope }) {
    const chosen = chooseFigures(wantedFigures(level.figures), {
      room: roomFrom(content.items, level.from),
      pick: level.pick,
      found: ctx.progress.collection(SET),
      shuffle: ctx.rng.shuffle,
    })
    // With no figure that fits there is nothing to ask and the session is over at once; `check`
    // keeps such a level out of a lesson.
    session.start({ groups: chosen.length })

    // What was found on other days is there to see while the scene comes in, and a moment longer.
    // With nothing found yet there is nothing to show: the album first appears at the end.
    const found = ctx.progress.collection(SET)
    const inAlbum = level.album === false ? [] : wantedFigures(level.album === true ? undefined : level.album)
    const album = chosen.length > 0 && inAlbum.length > 0 ? createAlbum(inAlbum, found, { scope }) : undefined
    let opened = album !== undefined && inAlbum.some((figure) => (found[figure.id] ?? 0) > 0)
    board.replaceChildren()
    if (album) board.append(album.element)
    if (album && opened) play(scope, album.show()).catch(() => {})

    /** The figure before this one, still on the board. @type {ReturnType<typeof createSky> | undefined} */
    let before
    for (const figure of chosen) {
      const stars = starRow(content.items, { from: level.from, nameFrom: level.nameFrom }, figure.points.length)
      await before?.leave()
      const sky = createSky(figure, stars, { ctx, scope, glimpse: level.glimpse })
      before = sky
      board.append(sky.element)
      sky.open()
      // The stars come out when the scene is ready for them: until then a tap would be lost.
      await session.beginGroup({ steps: stars.length })
      if (album && opened) {
        opened = false
        await scope.delay(ALBUM_OPEN_MS)
        play(scope, album.hide()).catch(() => {})
      }
      sky.enter()

      for (const [index, { item, named }] of stars.entries()) {
        const nextIs = ctx.i18n.parts('nextIs', { name: session.itemPart(item.id) })
        const first = index === 0
        await session.ask({
          expected: item.id,
          // All the stars that are left, also the ones the camera has not come to: the frames may be cut
          // again while a question waits, and a star out of sight cannot be tapped anyway.
          tiles: sky.tiles,
          prompt: first ? [...ctx.i18n.parts('joinInOrder'), { text: ' ' }, ...nextIs] : nextIs,
          // The task is said once for the whole figure; after that silence brings only the next item.
          reprompt: first ? undefined : nextIs,
          silent: !first && !named,
          visual: item.glyph,
          // The same rhythm as counting: only the name.
          announce: 'name',
          // The row is known, so a tap ahead of the rays is an answer, not noise; and so is which star
          // comes next, so only that one is shown as taken.
          ahead: true,
          upcoming: stars.slice(index + 1).map((star) => star.item.id),
          onCorrect: () => {
            ctx.sfx.note(noteFor(index))
            ctx.sfx.play('sparkle')
            // Found is found: a child who leaves during the praise keeps the figure.
            if (index === stars.length - 1) ctx.progress.collect(SET, figure.id)
            sky.light(index)
          },
        })
        sky.tiles.delete(item.id)
      }

      await sky.finished()
      await session.say(ctx.i18n.phraseParts(figure.names))
      // A moment to look at the animal before the next figure, or the album, takes the screen.
      await scope.delay(LOOK_MS)
    }

    // The figures of this session land in the album, among the ones found before.
    if (album && before) {
      await before.leave()
      await play(
        scope,
        album.find(
          chosen.map((figure) => figure.id),
          () => ctx.sfx.play('sparkle'),
        ),
      )
      await scope.delay(ALBUM_MS)
      // The win has stars of its own to show: the album makes way for it.
      await play(scope, album.hide())
    }
  },
}
