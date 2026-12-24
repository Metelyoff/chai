import { h } from '../../../engine/dom.js'

/*
 * A meadow at dusk in midsummer, under a sky that takes nearly the whole picture. Everything is our
 * own flat drawing: the owlet who watches the stars, its telescope, the fireflies, the hills.
 *
 * The picture is a stack of layers, far to near, and every one carries the class `depth`: it shifts
 * with the lean of the device by its own amount, and the lake, which mirrors the sky, shifts the
 * other way. A layer is one SVG, not a crowd of elements, and nothing in it loops but a few sparks
 * and the owlet's breathing (both `ambient`).
 *
 * The sky is left calm on purpose: a board may lie over it (`stage--overlay`), so whatever tells the
 * story lives in the band of ground at the bottom and between the two round buttons at the top.
 */

/** A plump five-pointed star about the point 0,0, ten units to its tips: the shape of this world. */
const STAR =
  'M-1.5 -7.66Q0 -10 1.5 -7.66L2.59 -5.97Q3.41 -4.69 4.87 -4.31L6.83 -3.8Q9.51 -3.09 7.75 -0.94L6.47 0.62Q5.52 1.79 5.6 3.3L5.72 5.32Q5.88 8.09 3.29 7.08L1.41 6.35Q0 5.8 -1.41 6.35L-3.29 7.08Q-5.88 8.09 -5.72 5.32L-5.6 3.3Q-5.52 1.79 -6.47 0.62L-7.75 -0.94Q-9.51 -3.09 -6.83 -3.8L-4.87 -4.31Q-3.41 -4.69 -2.59 -5.97Z'

/**
 * @param {number} x
 * @param {number} y
 * @param {number} size 1 is ten units to the tips
 * @param {string} fill
 * @param {number} [turn] degrees
 */
const star = (x, y, size, fill, turn = 0) =>
  `<path d="${STAR}" transform="translate(${x} ${y}) rotate(${turn}) scale(${size})" fill="${fill}"/>`

/**
 * The same "chance" on every visit, so the sky never changes between two looks at it.
 * @param {number} seed
 */
function seeded(seed) {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Many dots as one path: each is a stroke of no length with round ends. @param {number[][]} points */
const dots = (points) => points.map(([x, y]) => `M${x.toFixed(1)} ${y.toFixed(1)}h.01`).join('')

/*
 * The far sky, on a field of 400 × 400 that covers the scene whatever its shape: the Milky Way
 * from the lower left to the upper right, as four ribbons one inside the other (a soft edge without
 * any blur), its dust, and the far stars. The dots keep their size in pixels on every screen.
 */
const FAR_SKY = (() => {
  const chance = seeded(20)
  const dust = Array.from({ length: 130 }, () => {
    const along = chance()
    // Three chances added up fall mostly near the middle of the ribbon.
    const across = (chance() + chance() + chance() - 1.5) * 52
    return [-40 + 480 * along + across * 0.53, 330 - 300 * along + across * 0.85]
  })
  const anywhere = (/** @type {number} */ count) => Array.from({ length: count }, () => [chance() * 400, chance() * 400])
  const way = 'M-40 330C90 300 150 200 230 160S360 80 440 30'
  const dot = 'fill="none" stroke-linecap="round" vector-effect="non-scaling-stroke"'
  return `<svg viewBox="0 0 400 400" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <g fill="none" stroke-linecap="round">
      <path d="${way}" stroke="#6f6be0" stroke-width="130" opacity=".08"/>
      <path d="${way}" stroke="#8d7ae6" stroke-width="86" opacity=".09"/>
      <path d="${way}" stroke="#c79be8" stroke-width="46" opacity=".09"/>
      <path d="${way}" stroke="#ffe3f4" stroke-width="16" opacity=".08"/>
    </g>
    <path d="${dots(dust)}" ${dot} stroke="#fff" stroke-width="1.5" opacity=".55"/>
    <path d="${dots(anywhere(56))}" ${dot} stroke="#dfe4ff" stroke-width="2" opacity=".75"/>
    <path d="${dots(anywhere(18))}" ${dot} stroke="#ffe9a8" stroke-width="3" opacity=".9"/>
  </svg>`
})()

/**
 * The nearer stars are four-pointed sparks, so that none of them is taken for a star to tap:
 * where each stands in percent of the scene, its size, and whether it twinkles.
 * @type {[number, number, number, boolean][]}
 */
const SPARKS = [
  [9, 27, 0.8, false],
  [22, 9, 1.1, true],
  [38, 21, 0.7, false],
  [52, 6, 0.9, false],
  [63, 30, 1.2, true],
  [79, 16, 0.8, true],
  [91, 36, 1, false],
  [14, 48, 0.9, true],
  [44, 43, 0.7, false],
  [84, 54, 0.7, true],
]

const MOON = `<svg viewBox="0 0 100 100" aria-hidden="true">
  <circle cx="50" cy="50" r="50" fill="#ffd9a0" opacity=".13"/>
  <circle cx="50" cy="50" r="40" fill="#ffe4b0" opacity=".18"/>
  <g class="night__moon-disc">
    <circle cx="50" cy="50" r="30" fill="#fff4d2"/>
    <circle cx="40" cy="42" r="6" fill="#f6dfa8"/>
    <circle cx="60" cy="57" r="8" fill="#f6dfa8"/>
    <circle cx="57" cy="36" r="3.5" fill="#f6dfa8"/>
    <circle cx="40" cy="63" r="3" fill="#f6dfa8"/>
  </g>
</svg>`

/* A bank of cloud lit from below by the last of the sunset. */
const CLOUD = `<svg viewBox="0 0 200 40" aria-hidden="true">
  <rect x="46" y="4" width="92" height="14" rx="7" fill="#8f4c8f"/>
  <rect x="14" y="14" width="160" height="14" rx="7" fill="#8f4c8f"/>
  <rect x="0" y="25" width="112" height="11" rx="5.5" fill="#8f4c8f"/>
  <rect x="24" y="24" width="140" height="5" rx="2.5" fill="#f79c6c" opacity=".75"/>
  <rect x="6" y="33" width="96" height="3" rx="1.5" fill="#f79c6c" opacity=".75"/>
</svg>`

/* The hills stretch to the width of the scene; each is filled down to its foot. */
const FAR_HILLS = `<svg viewBox="0 0 400 100" preserveAspectRatio="none" aria-hidden="true">
  <path d="M0 100V34C28 24 52 8 88 9S150 31 190 27 252 41 296 37 352 13 400 9V100Z" fill="#5b3180"/>
</svg>`

const MID_HILLS = `<svg viewBox="0 0 400 100" preserveAspectRatio="none" aria-hidden="true">
  <path d="M0 100V20C36 6 76 2 118 11S196 32 246 29 330 6 400 15V100Z" fill="#38226a"/>
</svg>`

/* What the lake mirrors: the path of the moon and a few stars, as streaks of light. */
const GLINTS = `<svg viewBox="0 0 400 40" preserveAspectRatio="none" aria-hidden="true">
  <g fill="none" stroke="#fff0c9" stroke-linecap="round">
    <path d="M283 7h26M277 15h38M287 23h18M291 31h10" stroke-width="3.2"/>
    <path d="M26 9h14M88 19h10M146 8h18M200 21h12M352 12h16M118 30h14M236 9h9M60 31h8M376 27h10" stroke-width="2.2" opacity=".6"/>
  </g>
</svg>`

/* Grass in two tones, and blades along its crest whose thickness stays the same on every screen. */
const MEADOW = `<svg viewBox="0 0 400 100" preserveAspectRatio="none" aria-hidden="true">
  <path d="M0 100V15C56 3 118 5 180 12S300 17 400 7V100Z" fill="#15404f"/>
  <path d="M0 100V52C70 40 150 46 230 52S340 48 400 40V100Z" fill="#0e2f3d"/>
  <path d="M22 13v-9M27 13l3-7M17 14l-3-6M118 7v-8M124 8l3-6M206 15v-9M212 15l3-6M200 15l-2-5M292 16v-8M298 16l3-6M352 11v-8M346 12l-3-6M70 9l2-6M250 16l-2-6"
    fill="none" stroke="#1f5b68" stroke-width="2.5" stroke-linecap="round" vector-effect="non-scaling-stroke"/>
</svg>`

/*
 * The stargazer: an owlet in a scarf, on a field of 80 × 96, looking up and to the right. The head,
 * the eyes and the wings are groups of their own, so that it can tilt its head, blink and flap.
 */
const OWL_PARTS = `<path d="M24 78 13 91h17z" fill="#b5551d"/>
  <rect x="27" y="86" width="11" height="7" rx="3.5" fill="#ffb02e"/>
  <rect x="43" y="86" width="11" height="7" rx="3.5" fill="#ffb02e"/>
  <path class="owl__wing owl__wing--left" d="M18 51C8 58 6 72 13 82c8-5 11-16 9-27z" fill="#c4611f"/>
  <path class="owl__wing owl__wing--right" d="M62 51c10 7 12 21 5 31-8-5-11-16-9-27z" fill="#c4611f"/>
  <ellipse cx="40" cy="64" rx="24" ry="26" fill="#ea8a3e"/>
  <ellipse cx="40" cy="70" rx="15.5" ry="17.5" fill="#ffe6b8"/>
  <path d="M32 63l3.5 3.5 3.5-3.5M41 63l3.5 3.5 3.5-3.5M36.5 72l3.5 3.5 3.5-3.5" fill="none" stroke="#f1b877" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M17 44c14 8 32 8 46 0l2 8c-15 8-35 8-50 0z" fill="#35c9b8"/>
  <path d="M50 53l11 15-9 3-7-16z" fill="#1fa293"/>
  <g class="owl__head">
    <path d="M13 3q0 11 3 20l17-12Q21 10 13 3zM67 3q0 11-3 20L47 11q12-1 20-8z" fill="#c4611f"/>
    <ellipse cx="40" cy="29" rx="27" ry="21" fill="#ea8a3e"/>
    <circle cx="28.5" cy="30" r="12.5" fill="#fff1d6"/>
    <circle cx="51.5" cy="30" r="12.5" fill="#fff1d6"/>
    <g class="owl__eyes">
      <circle cx="31" cy="27.5" r="7.4" fill="#2b2148"/>
      <circle cx="54" cy="27.5" r="7.4" fill="#2b2148"/>
      <circle cx="33.6" cy="24.6" r="2.7" fill="#fff"/>
      <circle cx="56.6" cy="24.6" r="2.7" fill="#fff"/>
      <circle cx="28.6" cy="30.4" r="1.2" fill="#fff" opacity=".7"/>
      <circle cx="51.6" cy="30.4" r="1.2" fill="#fff" opacity=".7"/>
    </g>
    <path d="M36.5 35.5h7.5l-3.75 7z" fill="#ffb02e" stroke="#ffb02e" stroke-width="2" stroke-linejoin="round"/>
    <ellipse cx="18.5" cy="38.5" rx="3.4" ry="2.3" fill="#ff8f7d" opacity=".85"/>
    <ellipse cx="61.5" cy="38.5" rx="3.4" ry="2.3" fill="#ff8f7d" opacity=".85"/>
  </g>`

const OWL = `<svg viewBox="0 0 80 96" aria-hidden="true">${OWL_PARTS}</svg>`

/*
 * The telescope, on the same field as the owlet. The tube is drawn level, pointing right, through the
 * joint of the tripod at 40,46: the timelines turn it about that point to look at a part of the sky.
 */
const SCOPE_TUBE = `<rect x="7" y="42" width="11" height="8" rx="2.5" fill="#6f7bd0"/>
    <rect x="14" y="39" width="46" height="14" rx="4" fill="#f4f6ff"/>
    <rect x="29" y="39" width="7" height="14" fill="#35c9b8"/>
    <rect x="54" y="36" width="20" height="20" rx="5.5" fill="#ffc93c"/>
    <ellipse cx="74" cy="46" rx="3" ry="8" fill="#a8ecff"/>`

const SCOPE = `<svg viewBox="0 0 80 96" aria-hidden="true">
  <path d="M40 48 21 92M40 48v44M40 48l19 44" fill="none" stroke="#8f9be6" stroke-width="5" stroke-linecap="round"/>
  <g class="scope__tube">${SCOPE_TUBE}</g>
  <circle cx="40" cy="47" r="6.5" fill="#6f7bd0"/>
</svg>`

/** A firefly, wings up and its tail alight: the thing to count in this world. */
export const FIREFLY = `<svg viewBox="0 0 32 32" aria-hidden="true">
  <circle cx="16" cy="19" r="12.5" fill="#f4ff8a" opacity=".22"/>
  <ellipse cx="9" cy="9.5" rx="6.8" ry="3.8" transform="rotate(-32 9 9.5)" fill="#dff3ff"/>
  <ellipse cx="23" cy="9.5" rx="6.8" ry="3.8" transform="rotate(32 23 9.5)" fill="#dff3ff"/>
  <path d="M14 6.5q-1.5-3-4-3.5M18 6.5q1.5-3 4-3.5" fill="none" stroke="#3a2f63" stroke-width="1.3" stroke-linecap="round"/>
  <ellipse cx="16" cy="20" rx="5.8" ry="8" fill="#ffe84a"/>
  <ellipse cx="16" cy="21" rx="3.2" ry="5" fill="#fffbd0"/>
  <path d="M10.8 17.5h10.4M10.4 21.5h11.2" fill="none" stroke="#f0b72e" stroke-width="1.1" stroke-linecap="round"/>
  <ellipse cx="16" cy="13" rx="5" ry="3.6" fill="#54477f"/>
  <circle cx="16" cy="8.8" r="3.7" fill="#3a2f63"/>
  <circle cx="14.6" cy="8.2" r=".9" fill="#fff"/>
  <circle cx="17.4" cy="8.2" r=".9" fill="#fff"/>
</svg>`

/** A glass jar with a few fireflies already in it: where the counted ones go. */
export const JAR = `<svg viewBox="0 0 32 32" aria-hidden="true">
  <path d="M10 7h12v3.5c3 1.2 5 3.8 5 7.5v8a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4v-8c0-3.7 2-6.3 5-7.5z" fill="#bfe4ff"/>
  <path d="M11.5 12.3h9c2.6 1 4 3 4 5.7v7.5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2V18c0-2.7 1.4-4.7 4-5.7z" fill="#24336f"/>
  <circle cx="13" cy="22" r="3.4" fill="#f4ff8a" opacity=".3"/>
  <circle cx="13" cy="22" r="1.7" fill="#ffe84a"/>
  <circle cx="20" cy="17.5" r="3" fill="#f4ff8a" opacity=".3"/>
  <circle cx="20" cy="17.5" r="1.5" fill="#ffe84a"/>
  <circle cx="19" cy="24.5" r="2.6" fill="#f4ff8a" opacity=".3"/>
  <circle cx="19" cy="24.5" r="1.3" fill="#ffe84a"/>
  <path d="M9.6 17v7.5" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round" opacity=".75"/>
  <rect x="8.5" y="2" width="15" height="6.5" rx="2" fill="#35c9b8"/>
  <rect x="8.5" y="5.8" width="15" height="2.7" rx="1" fill="#1fa293"/>
</svg>`

/* A shooting star flying to the left: three tails one inside the other fade without a gradient. */
const COMET = `<svg viewBox="0 0 120 40" aria-hidden="true">
  <path d="M22 7 119 19.5v1L22 33z" fill="#fff3b0" opacity=".3"/>
  <path d="M22 11 92 19.6v.8L22 29z" fill="#fff3b0" opacity=".45"/>
  <path d="M22 15 64 19.7v.6L22 25z" fill="#fff" opacity=".7"/>
  <path d="M100 11h.01M82 30h.01M110 26h.01" fill="none" stroke="#fff3b0" stroke-width="2.5" stroke-linecap="round"/>
  ${star(20, 20, 1.6, '#ffd84a', 14)}
  ${star(20, 20.5, 1, '#fff6b0', 14)}
</svg>`

/**
 * Small constellations for the row that counts the stages, on a field of 48 × 48: where the stars
 * stand, and whether the last is joined to the first. They come round again after the fifth stage.
 * @type {{ stars: [number, number][], closed?: boolean }[]}
 */
const SIGNS = [
  { stars: [[8, 36], [19, 14], [30, 30], [40, 11]] },
  { stars: [[9, 14], [22, 24], [36, 17], [38, 37]] },
  { stars: [[24, 8], [9, 27], [24, 40], [39, 27]], closed: true },
  { stars: [[8, 12], [24, 36], [40, 12]] },
  { stars: [[8, 34], [15, 15], [31, 10], [40, 25], [30, 39]] },
]

/**
 * One mark of that row. Both looks are in it and the stylesheet shows one: a faint sketch of dots
 * while the stage is still to play, the stars and their rays once it is lit.
 * @param {number} index
 */
function signMarkup(index) {
  const { stars, closed } = SIGNS[index % SIGNS.length]
  const line = `${stars.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join('')}${closed ? 'Z' : ''}`
  return `<svg viewBox="0 0 48 48" aria-hidden="true">
    <g class="sign__off" fill="none" stroke="#c4c0f2" stroke-linecap="round">
      <path d="${line}" stroke-width="2" stroke-dasharray=".1 5"/>
      <path d="${dots(stars)}" stroke-width="7.5"/>
    </g>
    <g class="sign__on">
      <path d="${line}" fill="none" stroke="#ffe9a8" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
      ${stars.map(([x, y], i) => star(x, y, i % 2 ? 0.66 : 0.84, '#ffd84a', i * 20)).join('')}
    </g>
  </svg>`
}

/** The picture on the menu card: the owlet at its telescope under a lit constellation. */
export const cover = `<div class="cover cover--night">
  <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <path d="M12 30h.01M30 52h.01M44 12h.01M88 22h.01M92 48h.01M64 50h.01M20 14h.01M74 8h.01" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" opacity=".8"/>
    <circle cx="80" cy="60" r="15" fill="#ffe4b0" opacity=".22"/>
    <circle cx="80" cy="60" r="10.5" fill="#fff4d2"/>
    <path d="M26 34 44 20 62 32 78 17" fill="none" stroke="#ffe9a8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    ${star(26, 34, 0.72, '#ffd84a', -8)}${star(44, 20, 0.92, '#ffd84a', 6)}${star(62, 32, 0.72, '#ffd84a', 14)}${star(78, 17, 0.84, '#ffd84a', -4)}
    <path d="M0 100V70C16 62 30 60 46 66S76 74 100 62V100Z" fill="#5b3180"/>
    <path d="M0 100V78C20 72 44 74 64 78S88 76 100 72V100Z" fill="#38226a"/>
    <path d="M0 100V86C24 80 52 82 72 86S92 84 100 82V100Z" fill="#15404f"/>
    <svg x="46" y="50" width="37.5" height="45" viewBox="0 0 80 96">
      <path d="M40 48 21 92M40 48v44M40 48l19 44" fill="none" stroke="#8f9be6" stroke-width="5" stroke-linecap="round"/>
      <g transform="rotate(-42 40 46)">${SCOPE_TUBE}</g>
      <circle cx="40" cy="47" r="6.5" fill="#6f7bd0"/>
    </svg>
    <svg x="19" y="49" width="38.3" height="46" viewBox="0 0 80 96">${OWL_PARTS}</svg>
  </svg>
</div>`

/** How many fireflies make a row of the step display: a ten, as in a ten-frame. */
const ROW = 10

/**
 * The row that counts the stages: one small constellation for each, a faint sketch until it is lit.
 * @param {import('../../types.js').SceneRefs} refs
 * @param {number} count
 */
export function setSigns(refs, count) {
  refs.night.style.setProperty('--signs', String(count))
  refs.signs.replaceChildren(
    ...Array.from({ length: count }, (_, index) => h('span', { class: 'night__sign', html: signMarkup(index) })),
  )
}

/**
 * The step display of a new stage: one sleeping firefly for each step, in rows of ten with a gap
 * after the fifth, so that a full row is seen as a ten and half a row as a five. A long low field
 * (the whole screen on its side) lays them in rows of twenty instead, two tens side by side: the
 * stylesheet picks, so both sets of measures are given.
 * @param {import('../../types.js').SceneRefs} refs
 * @param {number} count
 */
export function setFlies(refs, count) {
  const style = refs.night.style
  /** @param {string} name @param {number} row how many stand in a full row */
  const measures = (name, row) => {
    const cols = Math.max(1, Math.min(count, row))
    style.setProperty(`--${name}cols`, String(cols))
    style.setProperty(`--${name}rows`, String(Math.max(1, Math.ceil(count / row))))
    // The gaps a row has in it, counted in single gaps: one after every five, and one more
    // between the tens. Their width is a part of the row's.
    style.setProperty(`--${name}gaps`, String(Math.floor((cols - 1) / 5) + (cols > ROW ? 1 : 0)))
  }
  measures('', ROW)
  measures('wide-', ROW * 2)
  refs.flies.replaceChildren(...Array.from({ length: count }, () => h('span', { class: 'night__fly' })))
}

/**
 * Draw the meadow. Returns the pieces the timelines move.
 * @param {HTMLElement} scene
 */
export function buildScene(scene) {
  /** @param {string} name @param {string} [html] */
  const layer = (name, html) =>
    h('div', { class: `night__layer night__${name} depth${name === 'meadow' ? ' depth--ground' : ''}`, html })

  const sparks = h(
    'div',
    { class: 'night__layer night__sparks depth' },
    ...SPARKS.map(([x, y, size, twinkles], index) =>
      h('span', {
        class: `night__spark${index % 3 === 0 ? ' night__spark--warm' : ''}${twinkles ? ' ambient' : ''}`,
        style: { left: `${x}%`, top: `${y}%`, '--size': size, '--wait': `${(index * -0.7).toFixed(1)}s` },
      }),
    ),
  )
  const moon = layer('moon', MOON)
  const comets = Array.from({ length: 3 }, () => h('div', { class: 'night__comet', html: COMET }))

  // The owlet hops in one box and breathes in another: the timelines own the first, the stylesheet the second.
  const owl = h('div', { class: 'night__owl' }, h('div', { class: 'night__breath ambient', html: OWL }))
  const scope = h('div', { class: 'night__scope', html: SCOPE })
  const gazer = h('div', { class: 'night__gazer' }, scope, owl)
  const flies = h('div', { class: 'night__flies' })
  const field = h('div', { class: 'night__field' }, flies)
  const cast = h('div', { class: 'night__layer night__cast depth depth--ground' }, gazer, field)
  const signs = h('div', { class: 'night__signs' })

  /* Everything stands in one box, because a size container cannot be styled by its own size. */
  const night = h(
    'div',
    { class: 'night', attrs: { 'aria-hidden': 'true' } },
    layer('far-sky', FAR_SKY),
    sparks,
    moon,
    layer('cloud', CLOUD),
    ...comets,
    layer('far-hills', FAR_HILLS),
    layer('mid-hills', MID_HILLS),
    layer('lake', GLINTS),
    layer('meadow', MEADOW),
    cast,
    signs,
  )

  scene.classList.add('scene', 'scene--night')
  scene.append(night)

  const find = (/** @type {Element} */ root, /** @type {string} */ selector) =>
    /** @type {SVGElement} */ (root.querySelector(selector))
  return {
    scene,
    night,
    cast,
    signs,
    flies,
    comets,
    owl,
    head: find(owl, '.owl__head'),
    eyes: find(owl, '.owl__eyes'),
    wingLeft: find(owl, '.owl__wing--left'),
    wingRight: find(owl, '.owl__wing--right'),
    tube: find(scope, '.scope__tube'),
    moonDisc: find(moon, '.night__moon-disc'),
  }
}
