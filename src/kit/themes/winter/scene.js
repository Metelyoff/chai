import flagIcon from '~icons/fluent-emoji-flat/chequered-flag'
import bigTreeIcon from '~icons/fluent-emoji-flat/christmas-tree'
import treeIcon from '~icons/fluent-emoji-flat/evergreen-tree'
import fireworksIcon from '~icons/fluent-emoji-flat/fireworks'
import starIcon from '~icons/fluent-emoji-flat/glowing-star'
import penguinIcon from '~icons/fluent-emoji-flat/penguin'
import snowflakeIcon from '~icons/fluent-emoji-flat/snowflake'
import snowmanIcon from '~icons/fluent-emoji-flat/snowman'
import giftIcon from '~icons/fluent-emoji-flat/wrapped-gift'
import { h, icon } from '../../../engine/dom.js'
import { layer } from '../../ui/layer.js'

/*
 * A snowy valley on New Year's night. Our own flat shapes for the elves, the motor-sled, the
 * hills, the snow, the puffs and the finish gate; the trees and the spectators are Fluent Emoji.
 *
 * Nothing here loops except the sleds' bob and the snowfall (both `ambient`): the scenery stands
 * still until an answer sends it rushing past, so it never competes with the task.
 */

/* One drawing for every sled: the hull takes its colour from `--sled` and `--sled-dark`. */
const SLED = `<svg viewBox="0 0 120 72" aria-hidden="true">
  <path class="sled__steel" d="M26 22 14 8" fill="none" stroke-width="7" stroke-linecap="round"/>
  <rect class="sled__motor" x="12" y="20" width="26" height="16" rx="6"/>
  <path class="sled__hull" d="M14 30h50c7 0 7-10 16-10h14c11 0 18 9 18 19 0 8-6 13-14 13H26c-10 0-16-6-16-14 0-5 1-8 4-8z"/>
  <path class="sled__trim" d="M18 42h86" fill="none" stroke-width="4" stroke-linecap="round"/>
  <circle fill="#ffd95e" cx="104" cy="32" r="5"/>
  <path class="sled__steel" d="M34 52v11M84 52v11" fill="none" stroke-width="5"/>
  <path class="sled__steel" d="M8 64h90c9 0 14-5 16-13" fill="none" stroke-width="6" stroke-linecap="round"/>
  <path d="M86 22V9a6 6 0 0 0-12 0" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/>
  <path d="M86 20V9a6 6 0 0 0-12 0" fill="none" stroke="#e8413c" stroke-width="5" stroke-dasharray="4 5"/>
</svg>`

const CLOUD = `<svg viewBox="0 0 60 44" aria-hidden="true">
  <circle cx="18" cy="27" r="13"/><circle cx="35" cy="20" r="16"/><circle cx="46" cy="30" r="11"/>
</svg>`

const HILLS = `<svg viewBox="0 0 400 100" preserveAspectRatio="none" aria-hidden="true">
  <path d="M0 100V50C60 18 120 30 170 46s110 4 150-20 60-4 80 6v64z" fill="#5d74cf"/>
  <path d="M0 100V72c50-22 110-18 170-4s120 6 230-18v50z" fill="#93a8ea"/>
</svg>`

const SNOW = `<svg viewBox="0 0 400 100" preserveAspectRatio="none" aria-hidden="true">
  <path d="M0 10C70 0 130 1 200 6s140 2 200-5v99H0z" fill="#eef4ff"/>
</svg>`

/* The chequered cloth of the finish gate: six squares by two. */
const CHEQUERS = Array.from({ length: 12 }, (_, i) => {
  const column = i % 6
  const row = Math.floor(i / 6)
  return (column + row) % 2 ? '' : `<rect x="${2 + column * 11}" y="${4 + row * 12}" width="11" height="12"/>`
}).join('')

const GATE = `<svg viewBox="0 0 70 120" aria-hidden="true">
  <path d="M10 16v104M60 16v104" fill="none" stroke="#fff" stroke-width="8"/>
  <path d="M10 30v90M60 30v90" fill="none" stroke="#e8413c" stroke-width="8" stroke-dasharray="9 9"/>
  <rect x="2" y="4" width="66" height="24" rx="3" fill="#fff"/>
  <g fill="#1c2452">${CHEQUERS}</g>
  <path d="M0 120c4-7 16-7 20 0zM50 120c4-7 16-7 20 0z" fill="#eef4ff"/>
</svg>`

/* The end of the road on the gauge: one flag of the gate's cloth, drawn bold enough for 24 px. */
const FLAG = `<svg viewBox="0 0 40 40" aria-hidden="true">
  <path d="M8 5v32" fill="none" stroke="#dfe8ff" stroke-width="4" stroke-linecap="round"/>
  <rect x="9" y="4" width="28" height="20" rx="2" fill="#fff"/>
  <path d="M9 4h9.3v10H9zM27.7 4H35a2 2 0 0 1 2 2v8h-9.3zM18.3 14h9.4v10h-9.4z" fill="#1c2452"/>
</svg>`

/*
 * The drivers: New Year helpers, drawn here in the manner of the emoji around them. All three
 * share a face, big pointed ears, a suit with a jagged collar and a mitten on the lever; each
 * has a cap of its own shape and colour, so they are told apart even at the size of a fingernail.
 * They look and reach to the right, the way they drive; the sled hides them from the waist down.
 */
const EARS = `<path d="M21 40c-7-1-13-4-18-9 1 10 8 18 18 20z" fill="#ffc83d"/>
  <path d="M19 43c-4-1-7-2-10-5 2 5 5 9 10 10z" fill="#f59f00"/>
  <path d="M43 40c6-1 11-3 15-7-1 9-7 16-15 18z" fill="#ffc83d"/>
  <path d="M45 43c3-1 6-2 8-4-1 4-4 7-8 8z" fill="#f59f00"/>`

const FACE = `<circle cx="32" cy="45" r="13.5" fill="#ffc83d"/>
  <circle cx="26.5" cy="50.5" r="3.2" fill="#ff8f7d"/><circle cx="42.8" cy="50.2" r="2.8" fill="#ff8f7d"/>
  <ellipse cx="31.5" cy="45" rx="1.9" ry="2.6" fill="#402a32"/><ellipse cx="40.5" cy="45" rx="1.8" ry="2.6" fill="#402a32"/>
  <circle cx="37" cy="49.3" r="2" fill="#f59f00"/>
  <path d="M29.5 52q6.2 6.2 12.2 0-6 2-12.2 0z" fill="#402a32"/>`

/**
 * The part every helper shares below the chin.
 * @param {string} suit
 * @param {string} shade the arm, one tone darker
 * @param {string} collar
 * @param {string} mitten
 */
const body = (suit, shade, collar, mitten) => `<path d="M16 80c0-14 6-22 16-22s16 8 16 22z" fill="${suit}"/>
  <path d="M19 57l4 8 4.5-6 4.5 7 4.5-7 4.5 6 4-8c-4-5-22-5-26 0z" fill="${collar}"/>
  <path d="M41 69l15-5" fill="none" stroke="${shade}" stroke-width="7.5" stroke-linecap="round"/>
  <circle cx="58" cy="63" r="5" fill="${mitten}"/>`

/*
 * Ours: a green suit and a tall red cap that falls back, with a white brim and a white pompom.
 * Red, white and green together are worn by nobody else on the track: that is how he is found.
 */
const HERO = `<svg viewBox="0 0 64 80" aria-hidden="true">
  <path d="M47 33C47 13 29 0 11 9l-2 9c6-3 9 6 9 15z" fill="#e8413c"/>
  <path d="M18 33c0-9-3-18-9-15l1-5c8-3 14 8 14 20z" fill="#b3262f"/>
  <circle cx="8" cy="14" r="6.5" fill="#fff"/>
  ${EARS}
  ${body('#35a853', '#237a3b', '#e8413c', '#fff')}
  <circle cx="32" cy="72" r="2.4" fill="#ffc21a"/>
  ${FACE}
  <path d="M27 36h15c-1.5 4.5-6 5.5-9 2.5-2 2-5 1-6-2.5z" fill="#8a4b20"/>
  <rect x="15.5" y="29" width="33" height="8.5" rx="4.2" fill="#fff"/>
</svg>`

/* A rival in blue: a striped cap that stands straight up, with a gold bell on its tip. */
const RIVAL_BLUE = `<svg viewBox="0 0 64 80" aria-hidden="true">
  <path d="M17 33L27 7q2-3 4 0l16 26z" fill="#2f8fe6"/>
  <path d="M21.6 21h18l-3-5H23.5zM25.6 11h7.8l-1.8-3h-4.8z" fill="#fff"/>
  <circle cx="28.5" cy="5.5" r="5" fill="#ffc21a"/>
  ${EARS}
  ${body('#2f8fe6', '#1e63b4', '#fff', '#ffc21a')}
  ${FACE}
  <rect x="15.5" y="29" width="33" height="8.5" rx="4.2" fill="#1e63b4"/>
</svg>`

/* A rival in purple: a low cap with a long tail streaming back, and a pink scarf. */
const RIVAL_PURPLE = `<svg viewBox="0 0 64 80" aria-hidden="true">
  <path d="M47 33c0-12-9-19-20-19C18 14 10 12 4 7c0 10 6 17 14 17v9z" fill="#9a5fe0"/>
  <path d="M18 33v-9C10 24 4 17 4 7c2 7 8 11 14 11 4 0 6 6 6 15z" fill="#6c3cb3"/>
  <circle cx="6" cy="8" r="5.5" fill="#fff"/>
  <path d="M22 59C14 57 8 61 1 57l2 8c7 3 12-1 19 1z" fill="#ff8fb8"/>
  ${EARS}
  ${body('#9a5fe0', '#6c3cb3', '#ff8fb8', '#fff')}
  ${FACE}
  <rect x="15.5" y="29" width="33" height="8.5" rx="4.2" fill="#ff8fb8"/>
</svg>`

/** The rivals, one per stage in turn: who drives, and the colour of the sled (see `data-rival`). */
const RIVALS = [RIVAL_BLUE, RIVAL_PURPLE]

/**
 * A motor-sled with its driver, as markup: for the scene and for the menu card.
 * @param {string} elf SVG of the driver
 */
function sledMarkup(elf) {
  return `<span class="racer__puff">${CLOUD}</span>
    <span class="racer__streaks"><i></i><i></i><i></i></span>
    <span class="racer__elf">${elf}</span>
    <span class="racer__sled">${SLED}</span>
    <span class="racer__sneeze">${CLOUD}<span class="icon">${snowflakeIcon}</span></span>`
}

/**
 * One sled on the track. The outer box is as wide as the scene, so its `xPercent` is the place
 * along the track in percent of the scene, whatever the size of the screen; the sprite inside
 * hops and skids; the innermost box only bobs.
 * @param {string} kind `hero` or `rival`
 * @param {string} elf
 */
function racer(kind, elf) {
  const bob = h('div', { class: 'racer__bob ambient', html: sledMarkup(elf) })
  const sprite = h('div', { class: 'racer__sprite' }, bob)
  const box = h('div', { class: `racer racer--${kind}` }, sprite)
  const find = (/** @type {string} */ selector) => /** @type {HTMLElement} */ (bob.querySelector(selector))
  return {
    box,
    sprite,
    elf: find('.racer__elf'),
    puff: find('.racer__puff'),
    streaks: find('.racer__streaks'),
    sneeze: find('.racer__sneeze'),
  }
}

/**
 * A strip of scenery three scenes wide, made of three equal parts: shifted by a third of its width
 * it looks the same, so it can rush past for as long as it likes. The middle part is the one in
 * sight at rest; the parts beside it are what shows at the edges when the picture leans.
 * @param {string} kind
 * @param {() => HTMLElement[]} things what stands in one part
 */
function strip(kind, things) {
  return h(
    'div',
    { class: `scroll scroll--${kind}`, attrs: { 'aria-hidden': 'true' } },
    ...Array.from({ length: 3 }, () => h('div', { class: 'scroll__part' }, ...things())),
  )
}

/** The picture on the menu card: our elf on the red sled, the lit tree behind. */
export const cover = `<div class="cover cover--winter">
  <span class="cover__hill"></span>
  <span class="icon cover__tree">${bigTreeIcon}</span>
  <span class="cover__snow"></span>
  <span class="icon cover__gift">${giftIcon}</span>
  <div class="cover__sled">${sledMarkup(HERO)}</div>
</div>`

/**
 * The row of presents at the top: one place for each stage, a pale shape until its race is won.
 * @param {HTMLElement} row
 * @param {number} count
 */
export function setGifts(row, count) {
  row.style.setProperty('--n', String(count))
  row.replaceChildren(...Array.from({ length: count }, () => h('span', { class: 'gifts__slot' }, icon(giftIcon))))
}

/**
 * The places under the big tree: one present for each stage, unseen until its race is won. Up to
 * two stand in one row; more make a heap of two rows, the back one first and the longer, so
 * that every present can be told from the others.
 * @param {HTMLElement} pile
 * @param {number} count
 */
export function setPile(pile, count) {
  const back = count <= 2 ? count : Math.ceil(count / 2) + (count % 2 ? 0 : 1)
  const present = () => h('span', { class: 'pile__gift' }, icon(giftIcon))
  pile.style.setProperty('--across', String(back))
  pile.replaceChildren(
    ...Array.from({ length: count }, (_, i) => {
      const front = i >= back
      const inRow = front ? count - back : back
      const gift = present()
      if (front) gift.dataset.front = ''
      // Its place across the row, counted in presents from the middle of the tree.
      gift.style.setProperty('--at', String((front ? i - back : i) - (inRow - 1) / 2))
      return gift
    }),
  )
}

/**
 * The gauge of a new stage, a road to the finish flag: one stop of the same size for each gear.
 * @param {HTMLElement} pips
 * @param {number} count
 */
export function setGauge(pips, count) {
  pips.style.setProperty('--n', String(count))
  pips.replaceChildren(...Array.from({ length: count }, () => h('span', { class: 'pip' })))
}

/**
 * Put the gear in use on the round display; an empty string clears it.
 * @param {HTMLElement} dial
 * @param {string} glyph
 */
export function showGear(dial, glyph) {
  dial.textContent = glyph
  dial.toggleAttribute('data-on', glyph !== '')
  dial.toggleAttribute('data-wide', [...glyph].length > 1)
}

/**
 * A new rival takes the far lane: who drives, and the colour of the sled.
 * @param {HTMLElement} rival the rival's box on the track
 * @param {HTMLElement} driver
 * @param {number} group
 */
export function setRival(rival, driver, group) {
  const index = group % RIVALS.length
  driver.innerHTML = RIVALS[index]
  rival.dataset.rival = String(index)
}

/**
 * Draw the valley. Returns the pieces the timelines move.
 * @param {HTMLElement} scene
 */
export function buildScene(scene) {
  const gifts = h('div', { class: 'gifts' })
  const hero = racer('hero', HERO)
  const rival = racer('rival', RIVALS[0])

  const far = strip('far', () => [18, 49, 83].map((left) => place(icon(treeIcon, 'far-tree'), left)))
  const near = strip('near', () => [
    ...[6, 55, 90].map((left, i) => place(icon(treeIcon, `near-tree near-tree--${i}`), left)),
    place(icon(snowmanIcon, 'spectator spectator--snowman'), 31),
    place(icon(penguinIcon, 'spectator spectator--penguin'), 74),
    ...[20, 44, 66].map((left) => place(h('span', { class: 'bump' }), left)),
    ...[10, 36, 60, 86].map((left) => place(h('span', { class: 'groove' }), left)),
    ...[23, 48, 73, 97].map((left) => place(h('span', { class: 'groove groove--far' }), left)),
  ])

  const bigTree = h(
    'div',
    { class: 'bigtree' },
    icon(bigTreeIcon, 'bigtree__tree'),
    // The same picture in one dark colour, laid over the tree: it stands unlit until the win.
    icon(bigTreeIcon, 'bigtree__dark'),
    ...Array.from({ length: 6 }, (_, i) => h('span', { class: `bigtree__light bigtree__light--${i}` })),
    icon(starIcon, 'bigtree__star'),
  )

  const finish = h(
    'div',
    { class: 'finish', attrs: { 'aria-hidden': 'true' } },
    h('div', { class: 'finish__gate', html: GATE }, icon(flagIcon, 'finish__flag')),
  )

  const dial = h('div', { class: 'dash__dial' })
  const pips = h('div', { class: 'dash__pips' })
  // The flag stands outside `pips`: the timelines find a gear's stop by its index there.
  const dashFlag = h('span', { class: 'dash__flag', html: FLAG })
  const dash = h('div', { class: 'dash' }, dial, pips, dashFlag)
  const pile = h('div', { class: 'pile', attrs: { 'aria-hidden': 'true' } })

  const flyingGift = h('div', { class: 'flying-gift' }, icon(giftIcon))
  const fireworks = Array.from({ length: 3 }, (_, i) => icon(fireworksIcon, `firework firework--${i}`))
  const snowfall = h(
    'div',
    { class: 'snowfall', attrs: { 'aria-hidden': 'true' } },
    ...Array.from({ length: 6 }, () => h('span', { class: 'flake ambient' })),
  )
  const sky = h(
    'div',
    { class: 'sky', attrs: { 'aria-hidden': 'true' } },
    ...Array.from({ length: 9 }, () => h('span', { class: 'sky__star' })),
  )

  scene.classList.add('scene', 'scene--winter')
  scene.append(
    layer('sky', 0.1, sky),
    layer('hills', { depth: 0.25, ground: true }, h('div', { class: 'hills', html: HILLS })),
    layer('far', { depth: 0.4, ground: true }, far),
    // The race and all that stands along it: a present flies from the winner to the tree inside it.
    layer(
      'course',
      { depth: 0.7, ground: true },
      bigTree,
      h('div', { class: 'snow', html: SNOW }),
      h('div', { class: 'track' }),
      near,
      pile,
      finish,
      rival.box,
      hero.box,
      ...fireworks,
      flyingGift,
    ),
    layer('snowfall', 1.3, snowfall),
    // The row of presents and the gauge count, so they stand still, over the picture.
    gifts,
    dash,
  )

  const find = (/** @type {string} */ selector) => /** @type {HTMLElement} */ (bigTree.querySelector(selector))
  return {
    scene,
    gifts,
    dash,
    dial,
    pips,
    dashFlag,
    pile,
    far,
    near,
    finish,
    hero: hero.box,
    heroSprite: hero.sprite,
    heroElf: hero.elf,
    heroPuff: hero.puff,
    heroStreaks: hero.streaks,
    heroSneeze: hero.sneeze,
    rival: rival.box,
    rivalSprite: rival.sprite,
    rivalElf: rival.elf,
    bigTree,
    treeLights: /** @type {HTMLElement[]} */ ([...bigTree.querySelectorAll('.bigtree__light')]),
    treeDark: find('.bigtree__dark'),
    treeStar: find('.bigtree__star'),
    fireworks,
    flyingGift,
    // What the timelines remember between calls: the gears shown so far and how far the scenery ran.
    state: { glyphs: /** @type {string[]} */ ([]), travel: 0 },
  }
}

/**
 * Stand a piece of scenery at a place along its strip, in percent.
 * @template {HTMLElement} T
 * @param {T} element
 * @param {number} left
 * @returns {T}
 */
function place(element, left) {
  element.style.left = `${left}%`
  return element
}
