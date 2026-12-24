import anchorIcon from '~icons/fluent-emoji-flat/anchor'
import whaleIcon from '~icons/fluent-emoji-flat/spouting-whale'
import { h, icon } from '../../../engine/dom.js'
import { layer } from '../../ui/layer.js'

/*
 * The sea at golden hour, seen by the pirate at the wheel: the bow of the ship below, the sun going
 * down behind the island ahead. Everything but the whale and the anchor is our own flat drawing.
 *
 * Two things move against each other when the ship turns: the sea with all that is in it (`view`)
 * rolls and slides one way, the ship (`ship`) leans a little the other. Both are boxes the timelines
 * own; the layers that lean with the device are inside them and are never animated themselves.
 *
 * The ship's wheel is not ours: a mechanic may lay it over the middle of the deck, with a button at
 * each side. So there are only bare boards there when the scene is the whole screen: the compass
 * stands in one corner and the parrot sits in the other, below the buttons; the route is at the top.
 */

/* ── small shapes used more than once ──────────────────────────────── */

const INK = '#3a2140'

/** A barrel, 40 × 48, standing. */
const BARREL = `<path d="M6 3h28c6 13 6 29 0 42H6C0 32 0 16 6 3z" fill="#b5652f"/>
  <path d="M15 3h10c2.5 13 2.5 29 0 42H15c-2.5-13-2.5-29 0-42z" fill="#cf8143"/>
  <path d="M3.3 11h33.4l.9 5H2.4zM2.4 32h35.2l-.9 5H3.3z" fill="#5d6b99"/>`

const googly = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ r) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/><g class="googly ambient"><circle cx="${x + r * 0.22}" cy="${y + r * 0.2}" r="${r * 0.5}" fill="${INK}"/><circle cx="${x + r * 0.38}" cy="${y}" r="${r * 0.16}" fill="#fff"/></g>`

/** The island, 160 × 90: its foot is under the line of the sea. */
const ISLAND_PARTS = `<path d="M48 78C52 46 70 30 92 32s34 22 40 46z" fill="#58b947"/>
  <path d="M84 32.5c20-3 40 20 48 45.5H100c2-20-4-36-16-45.5z" fill="#3f9e45"/>
  <path d="M4 90c12-16 40-22 76-22s64 6 76 22z" fill="#ffd98a"/>
  <path d="M44 72C46 56 44 44 38 32l5-2c8 12 10 26 9 42zM118 74c4-12 5-22 3-32l5-1c3 12 2 22-1 33z" fill="#9a5a34"/>
  <path d="M41 32C30 20 16 24 10 36c10-5 20-5 31-4zM41 32c1-16 16-20 28-12-10 2-19 6-28 12zM41 32c-10 4-16 12-14 24 4-10 8-16 14-24zM41 32c12-1 22 6 23 18-6-9-13-14-23-18zM41 32C34 24 34 12 42 6c2 10 2 17-1 26z" fill="#2f8f4a"/>
  <path d="M123 42c-7-9-18-7-23 2 8-3 15-3 23-2zM123 42c2-11 13-14 22-7-8 1-15 3-22 7zM123 42c-7 3-11 9-9 17 3-7 5-11 9-17zM123 42c9 0 16 5 17 14-5-7-10-11-17-14z" fill="#2f8f4a"/>`

const LIGHTHOUSE = `<svg viewBox="0 0 64 80" aria-hidden="true">
  <path d="M6 80c2-12 12-18 26-18s24 6 26 18z" fill="#7b7fae"/>
  <path d="M22 28h20l5 40H17z" fill="#fff6e6"/>
  <path d="M20.8 38h22.4l1.3 10H19.5zM18.2 58h27.6l1.2 10H17z" fill="#e8433a"/>
  <rect x="17" y="24" width="30" height="6" rx="3" fill="${INK}"/>
  <rect class="lamp" x="23" y="12" width="18" height="13" rx="2" fill="#ffd23f"/>
  <path d="M19 13 32 2l13 11z" fill="#e8433a"/>
</svg>`

const SKULL_ROCK = `<svg viewBox="0 0 64 80" aria-hidden="true">
  <path d="M2 80c2-14 10-16 10-26C6 34 18 20 33 20s27 14 20 34c0 10 7 12 9 26z" fill="#a9a5d6"/>
  <path d="M42 22c14 6 17 19 11 32 0 10 7 12 9 26H46c2-20 8-38-4-58z" fill="#8c87c0"/>
  <ellipse cx="24" cy="45" rx="7" ry="8" fill="${INK}"/><ellipse cx="42" cy="45" rx="7" ry="8" fill="${INK}"/>
  <circle cx="26" cy="43" r="2.4" fill="#fff"/><circle cx="44" cy="43" r="2.4" fill="#fff"/>
  <path d="M20 62q13 10 26 0" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>
  <path d="M33 22c-1-6 0-9 2-12" fill="none" stroke="#9a5a34" stroke-width="3.5" stroke-linecap="round"/>
  <path d="M35 11C28 3 20 6 17 13c6-3 12-3 18-2zM35 11c2-9 11-11 18-5-7 1-12 2-18 5zM35 11c8 0 13 4 14 11-4-5-8-9-14-11z" fill="#2f8f4a"/>
</svg>`

/** What stands between two legs of the voyage; they come round again. */
const LANDMARKS = [LIGHTHOUSE, SKULL_ROCK]
/** @param {number} group */
export const landmarkArt = (group) => LANDMARKS[group % LANDMARKS.length]

/* ── the parrot ────────────────────────────────────────────────────── */

/*
 * On a field of 84 × 104, looking to the left, at the sea. Its feet stand at y = 86; the tail hangs
 * down behind the rail. Head, jaw and wings are groups of their own.
 */
const PARROT_TAIL = `<path d="M46 72 64 101l-9 3-17-26z" fill="#2a7de1"/><path d="M42 74l11 30-8-1-11-25z" fill="#e8433a"/>`
const PARROT_PARTS = `<path class="parrot__wing parrot__wing--left" d="M29 48C18 54 15 68 21 82c8-5 13-16 13-28z" fill="#2ba84a"/>
  <ellipse cx="44" cy="62" rx="20" ry="24" fill="#79d141"/>
  <ellipse cx="37" cy="66" rx="12" ry="17" fill="#ffe667"/>
  <g class="parrot__wing parrot__wing--right">
    <path d="M56 46c14 6 18 24 9 40-12-5-17-20-15-34z" fill="#2ba84a"/>
    <path d="M68.5 66c.6 7-.5 14-3.5 20-5-2-8.7-5.8-11.2-10.5z" fill="#2a7de1"/>
  </g>
  <rect x="31" y="83" width="11" height="6" rx="3" fill="#ff9d2e"/><rect x="45" y="83" width="11" height="6" rx="3" fill="#ff9d2e"/>
  <g class="parrot__head">
    <path d="M60 19l15-5-3 8 8 5-18 1z" fill="#c32f36"/>
    <circle cx="43" cy="29" r="20" fill="#79d141"/>
    <ellipse cx="34" cy="31" rx="10.5" ry="11" fill="#fff"/>
    <g class="parrot__jaw"><path d="M27 37c-8 0-11 4-10 9 5 2 11 0 14-6z" fill="#d9781a"/></g>
    <path d="M28 24C13 20 4 30 9 45c4-5 11-6 20-6z" fill="#ffb02e"/>
    <circle cx="19" cy="28.5" r="1.5" fill="#d9781a"/>
    <g class="parrot__eye"><circle cx="35" cy="29" r="5" fill="${INK}"/><circle cx="33.2" cy="27" r="1.9" fill="#fff"/></g>
    <path d="M23 23C25 6 60 4 63 25 52 17 36 16 23 23z" fill="#e8433a"/>
    <path d="M36 13h.01M47 11.5h.01M55 17h.01" stroke="#fff" stroke-width="4" stroke-linecap="round"/>
  </g>`
const PARROT = `<svg viewBox="0 0 84 104" aria-hidden="true">${PARROT_TAIL}${PARROT_PARTS}</svg>`

/* ── what comes up out of the haze: 120 × 120, the water at y = 104 ── */

const KRAKEN = `<svg viewBox="0 0 120 120" aria-hidden="true">
  <g fill="none" stroke="#a23fc4" stroke-width="11" stroke-linecap="round">
    <path class="sway ambient" d="M20 116C2 94 6 62 20 58c12-3 13 14 3 15"/>
    <path class="sway sway--back ambient" d="M100 116c18-22 14-60 0-64-12-3-13 14-3 15"/>
  </g>
  <path d="M30 118V62C30 32 44 16 60 16s30 16 30 46v56z" fill="#c964ea"/>
  <path d="M72 20c12 7 18 21 18 42v56H76c4-34 6-70-4-98z" fill="#b14fd6"/>
  <circle cx="50" cy="28" r="4" fill="#e6a1f7"/><circle cx="62" cy="23" r="2.6" fill="#e6a1f7"/><circle cx="42" cy="37" r="2.6" fill="#e6a1f7"/>
  ${googly(46, 56, 13)}${googly(76, 53, 16)}
  <path d="M42 79q18 18 38-2-3 24-20 24-15 0-18-22z" fill="${INK}"/>
  <path d="M50 95c4-6 14-6 19-1-5 9-14 9-19 1z" fill="#ff7d8a"/><path d="M50 83.5l8 2-1 8h-6z" fill="#fff"/>
  <path d="M34 118c-2-12 4-18 11-18s10 8 8 18zM67 118c-2-12 4-18 11-18s10 8 8 18z" fill="#d987f2"/>
</svg>`

/** @param {number} x @param {string} hat @param {string} back */
const skeleton = (x, hat, back) => `<g transform="translate(${x} 50)"><g class="dancer${back} ambient">
  <path d="M0 9v15M-6 14H6M-5 19H5M0 14-11 5M0 14 11 3M0 24-7 34M0 24 7 34" fill="none" stroke="#fff" stroke-width="3.6" stroke-linecap="round"/>
  <circle cy="0" r="9.5" fill="#fff"/><rect x="-5.5" y="5" width="11" height="7" rx="3" fill="#fff"/>
  <circle cx="-3.6" cy="0" r="2.5" fill="${INK}"/><circle cx="3.6" cy="0" r="2.5" fill="${INK}"/>
  <path d="M-3.5 6.5Q0 9 3.5 6.5" fill="none" stroke="${INK}" stroke-width="1.5" stroke-linecap="round"/>
  <path d="M-10-4C-8-15 8-15 10-4 4-7-4-7-10-4z" fill="${hat}"/>
</g></g>`
const BONE_SHIP = `<svg viewBox="0 0 120 120" aria-hidden="true">
  <path d="M60 6v80" stroke="#7a4a3a" stroke-width="5" stroke-linecap="round"/>
  <path d="M60 4 82 9 60 15z" fill="#e8433a"/>
  <path d="M18 24q42-13 84 0l5 50q-47-9-94 0z" fill="#4c3b80"/>
  <path d="M46 19.5q14-2 28 0l1.5 49.5q-15.5-1.5-31 0z" fill="#5d4a97"/>
  ${skeleton(33, '#ffc93c', '')}${skeleton(87, '#35c9b8', ' dancer--back')}
  <path d="M6 78h108L99 118H24z" fill="#8a5080"/><path d="M6 78h108l-3.5 9H9.7z" fill="#a9669b"/>
  <circle cx="38" cy="98" r="5.5" fill="#ffd23f"/><circle cx="60" cy="98" r="5.5" fill="#ffd23f"/><circle cx="82" cy="98" r="5.5" fill="#ffd23f"/>
</svg>`

const ROCKS = `<svg viewBox="0 0 120 120" aria-hidden="true">
  <path d="M0 118 8 92l13-11 15 8 8 29z" fill="#7f83b8"/><path d="M0 118 8 92l13-11 2 14-9 23z" fill="#a3a7d6"/>
  <path d="M82 118l10-27 12-5 11 13 5 19z" fill="#7f83b8"/><path d="M82 118l10-27 12-5-4 32z" fill="#a3a7d6"/>
  <path d="M22 118 34 72l13-10 5-19 20-4 14 6 5 23 11 12 6 38z" fill="#8d91c6"/>
  <path d="M22 118 34 72l13-10 5-19 20-4-9 28 3 18-14 33z" fill="#b4b8e2"/>
  <g class="bounce ambient">
    <path d="M52 25c-9-1-11-9-7-14l3 6 5-4c1 4 1 7-1 12zM82 25c9-1 11-9 7-14l-3 6-5-4c-1 4-1 7 1 12z" fill="#ff6b4a"/>
    <path d="M60 25V15M74 25V15M53 38l-6 5M81 38l6 5" stroke="#e24e31" stroke-width="3" stroke-linecap="round"/>
    <ellipse cx="67" cy="32" rx="17" ry="11" fill="#ff6b4a"/>
    <circle cx="60" cy="14" r="5" fill="#fff"/><circle cx="74" cy="14" r="5" fill="#fff"/><circle cx="61" cy="15" r="2.4" fill="${INK}"/><circle cx="73" cy="15" r="2.4" fill="${INK}"/>
    <path d="M60 33q7 6 14 0" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>
  </g>
</svg>`

const WHIRL = `<svg viewBox="0 0 120 120" aria-hidden="true">
  <ellipse cx="60" cy="82" rx="58" ry="24" fill="#d6fff2"/><ellipse cx="60" cy="83" rx="52" ry="20.5" fill="#1597a6"/>
  <g transform="translate(60 84) scale(1 .4)"><g class="spin ambient" fill="none" stroke-linecap="round">
    <path d="M44 0A44 44 0 0 1-22 38M-44 0A44 44 0 0 1 22-38" stroke="#8ff0df" stroke-width="7"/>
    <path d="M0 30A30 30 0 0 1-26-15M0-30A30 30 0 0 1 26 15" stroke="#5fd9d2" stroke-width="7"/>
    <path d="M15 0A15 15 0 0 1-8 13M-15 0A15 15 0 0 1 8-13" stroke="#8ff0df" stroke-width="6"/>
  </g></g>
  <ellipse cx="60" cy="86" rx="9" ry="4" fill="#0b5470"/>
  <g class="bounce ambient"><path d="M62 74c-2-9 2-14 7-15-5-13 3-23 13-23 11 0 16 10 12 20 5-1 9-4 13-9 5 16-3 32-22 33-11 0-20-1-23-6z" fill="#ffd23f"/>
    <path d="M74 60c5 8 15 9 22 4-1 9-8 13-14 12-6 0-9-7-8-16z" fill="#f2ae1c"/>
    <path d="M71 44c-6-1-11 1-13 5 4 4 10 4 14 2z" fill="#ff7a2f"/>
    ${googly(78, 43, 6.5)}</g>
</svg>`

const BARRELS = `<svg viewBox="0 0 120 120" aria-hidden="true">
  <g class="bounce ambient"><g transform="translate(6 62) rotate(-14 20 24)">${BARREL}</g></g>
  <g class="bounce bounce--late ambient"><g transform="translate(76 60) rotate(16 20 24)">${BARREL}</g></g>
  <g class="bounce ambient"><g transform="translate(34 40) scale(1.3 1.5)">${BARREL}</g>
    <path d="M42 47c2-9 34-9 36 0" fill="#3f9e45"/>
    <ellipse cx="60" cy="77" rx="19" ry="12" fill="${INK}"/>${googly(52, 77, 7.5)}${googly(68, 77, 7.5)}</g>
</svg>`

/** Funny, never scary: everything here looks at the ship with big eyes or dances. */
export const OBSTACLES = [
  { id: 'kraken', art: KRAKEN },
  { id: 'bone-ship', art: BONE_SHIP },
  { id: 'rocks', art: ROCKS },
  { id: 'whirlpool', art: WHIRL },
  { id: 'whale', art: whaleIcon },
  { id: 'barrels', art: BARRELS },
]

/* ── the sea and the ship ──────────────────────────────────────────── */

/** Clouds lit from below. */
const CLOUD = `<svg viewBox="0 0 120 50" aria-hidden="true">
  <path d="M16 46a14 14 0 0 1 0-28 22 22 0 0 1 40-8 18 18 0 0 1 30 8 14 14 0 0 1 18 28z" fill="#fff"/>
  <path d="M16 46a14 14 0 0 1-13-9c12 4 22-2 32 0s22 3 34-1 28 1 47-4a14 14 0 0 1-12 14z" fill="#ffd9b8"/>
</svg>`

/**
 * One period of a row of waves as a picture that repeats: it keeps its shape on a screen of any
 * width, which a stretched drawing would not.
 * @param {string} body @param {string} foam
 */
function crest(body, foam) {
  const line = 'M-2 7C8 7 10 2 18 2 26 16 52 20 78 7 88 7 90 2 98 2'
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 24"><path d="${line}V26H-2Z" fill="${body}"/><path d="${line}" fill="none" stroke="${foam}" stroke-width="3"/></svg>`
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
}

/*
 * The deck, stretched to the width of the scene: the bulwark, its inside, and boards that run
 * together towards the bow. Lines keep their thickness on every screen.
 */
const BOARDS = [-190, -120, -66, -22, 22, 66, 120, 190]
const DECK = `<svg viewBox="0 0 400 100" preserveAspectRatio="none" aria-hidden="true">
  <path d="M-10 48C80 42 160 24 200 6 240 24 320 42 410 48V104H-10z" fill="#a83a34"/>
  <path d="M-10 56C84 50 162 32 200 14 238 32 316 50 410 56V104H-10z" fill="#7f2a2f"/>
  <path d="M-10 84C100 74 172 46 200 26 228 46 300 74 410 84V104H-10z" fill="#e6ad68"/>
  <path d="${BOARDS.map((x) => `M${200 + x * 0.06} ${31 + Math.abs(x) * 0.012}L${200 + x * 1.35} 104`).join('')}" fill="none" stroke="#cc8d49" stroke-width="2.5" vector-effect="non-scaling-stroke"/>
  <path d="M40 48v30M86 42v29M128 34v26M272 34v26M314 42v29M360 48v30" fill="none" stroke="#a83a34" stroke-width="7" vector-effect="non-scaling-stroke"/>
  <path d="M-10 48C80 42 160 24 200 6 240 24 320 42 410 48" fill="none" stroke="#ffcf7d" stroke-width="9" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
  <path d="M-10 49.5C80 43.5 160 25.5 200 7.5 240 25.5 320 43.5 410 49.5" fill="none" stroke="#e39f4b" stroke-width="3" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
</svg>`

/** The spar over the bow, with a brass knob: it points at the island. */
const SPAR = `<svg viewBox="0 0 24 60" aria-hidden="true">
  <path d="M9.5 10h5L18 60H6z" fill="#9a5a34"/><path d="M12 10h2.5L18 60h-5z" fill="#7d4529"/>
  <path d="M7.6 38h8.8l.4 6H7.2z" fill="#ffc93c"/><circle cx="12" cy="8" r="7" fill="#ffc93c"/><circle cx="9.8" cy="5.8" r="2" fill="#fff3b8"/>
</svg>`

/** The compass on its stand, 80 × 100. The needle turns with the ship. */
const COMPASS = `<svg viewBox="0 0 80 100" aria-hidden="true">
  <path d="M26 38h28l8 62H18z" fill="#8c4526"/><path d="M42 38h12l8 62H46z" fill="#74371f"/>
  <path d="M21 74h38l1.2 8H19.8z" fill="#ffc93c"/>
  <circle cx="40" cy="28" r="26" fill="#f2ae1c"/><circle cx="40" cy="28" r="20" fill="#fff3d6"/>
  <path d="M40 11v4M40 41v4M23 28h4M53 28h4" stroke="#a9714a" stroke-width="2.6" stroke-linecap="round"/>
  <g class="compass__needle"><path d="M40 13l5 15H35z" fill="#d8323a"/><path d="M40 43l5-15H35z" fill="#5d6b99"/></g>
  <circle cx="40" cy="28" r="3" fill="${INK}"/>
</svg>`

const DROP = `<svg viewBox="0 0 20 26" aria-hidden="true"><path d="M10 1c5 7 8 11 8 16a8 8 0 0 1-16 0c0-5 3-9 8-16z" fill="#c9fbf3"/><path d="M6 17a4 4 0 0 0 4 4" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/></svg>`

const SPLASH = `<svg viewBox="0 0 120 80" aria-hidden="true">
  <path d="M2 80C6 52 2 40 10 26c6 10 8 18 14 22 0-20 6-34 16-46 4 16 6 26 14 34 4-14 12-24 22-30-2 16-2 26 4 34 6-8 14-12 22-14-6 14-2 34 14 54z" fill="#8ff0df"/>
  <path d="M18 80c2-14 6-20 12-24 4 6 8 8 14 6 2-8 6-14 12-18 0 10 4 16 12 18 6-2 10-6 16-8 0 10 4 18 12 26z" fill="#fff"/>
</svg>`

/* The mini ship of the route, sailing to the right. */
const BOAT = `<svg viewBox="0 0 48 48" aria-hidden="true">
  <path d="M24 6v28" stroke="#7d4529" stroke-width="3" stroke-linecap="round"/>
  <path d="M26 8c12 2 16 12 14 22H26z" fill="#e8433a"/><path d="M22 10C13 14 9 22 9 30h13z" fill="#fff"/>
  <path d="M29 8.7c4 5 5 13 4 21.3h4c1-7-1-14-4-18.5z" fill="#fff" opacity=".85"/>
  <path d="M4 33h41c-2 8-7 12-13 12H16C9 45 5 41 4 33z" fill="#8c4526"/><path d="M4 33h41l-1.2 4H4.8z" fill="#ffc93c"/>
</svg>`

const CHEST_LID = `<svg viewBox="0 0 120 52" aria-hidden="true">
  <path d="M4 52V32C4 14 16 3 32 3h56c16 0 28 11 28 29v20z" fill="#b5502c"/><path d="M8 24C11 11 20 3 32 3h56c12 0 21 8 24 21z" fill="#d2693a"/>
  <path d="M26 3h13v49H26zM81 3h13v49H81zM4 43h112v9H4z" fill="#ffc93c"/>
</svg>`
const CHEST_BODY = `<svg viewBox="0 0 120 62" aria-hidden="true">
  <path d="M4 0h112v50q0 12-12 12H16Q4 62 4 50z" fill="#a04425"/><path d="M4 28h112v5H4z" fill="#833420"/>
  <path d="M26 0h13v62H26zM81 0h13v62H81zM4 0h112v7H4z" fill="#ffc93c"/><rect x="49" y="0" width="22" height="24" rx="5" fill="#e8a11c"/><circle cx="60" cy="10" r="4" fill="${INK}"/><path d="M58 10h4l1.5 9h-7z" fill="${INK}"/>
</svg>`
const GOLD = `<svg viewBox="0 0 100 50" aria-hidden="true">
  <path d="M2 50C8 22 28 8 50 8s42 14 48 42z" fill="#f2ae1c"/>
  <circle cx="26" cy="32" r="9" fill="#ffd95a"/><circle cx="50" cy="20" r="10" fill="#ffe27a"/><circle cx="74" cy="32" r="9" fill="#ffd95a"/>
  <path d="M34 22l7-7 7 7-7 10z" fill="#ff5f7a"/><path d="M58 30l8-8 8 8-8 11z" fill="#35c9b8"/>
</svg>`
const TREASURES = [
  '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="#f2ae1c"/><circle cx="12" cy="12" r="8" fill="#ffe27a"/><path d="M12 7v10M8.5 12h7" stroke="#f2ae1c" stroke-width="2.5" stroke-linecap="round"/></svg>',
  '<svg viewBox="0 0 24 24"><path d="M6 3h12l5 7-11 13L1 10z" fill="#ff5f7a"/><path d="M6 3h12l-3 7H9z" fill="#ffb0bd"/></svg>',
  '<svg viewBox="0 0 24 24"><path d="M6 3h12l5 7-11 13L1 10z" fill="#24b8a5"/><path d="M6 3h12l-3 7H9z" fill="#9ff0e2"/></svg>',
]

/** What the `count` mechanic collects into: a barrel with a tail sticking out. */
export const FISH_BARREL = `<svg viewBox="0 0 48 56" aria-hidden="true">
  <path d="M22 14C16 10 13 5 14 1c5 0 9 2 11 5 3-3 7-4 12-3 0 5-4 9-9 12z" fill="#ff8a3d"/>
  <path d="M8 12h32c6 13 6 29 0 42H8C2 41 2 25 8 12z" fill="#b5652f"/><path d="M18 12h12c2.5 13 2.5 29 0 42H18c-2.5-13-2.5-29 0-42z" fill="#cf8143"/>
  <path d="M5.3 20h37.4l.9 5H4.4zM4.4 41h39.2l-.9 5H5.3z" fill="#5d6b99"/><ellipse cx="24" cy="12.5" rx="16" ry="4" fill="#5b2f22"/>
  <path d="M22 13c0-3 1-5 3-7 2 2 3 4 3 7z" fill="#ff8a3d"/>
</svg>`

/* ── the menu card ─────────────────────────────────────────────────── */

const SPOKES = [0, 45, 90, 135]
/** The picture on the menu card: the parrot on the wheel, the island ahead. */
export const cover = `<div class="cover cover--voyage">
  <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <circle cx="26" cy="40" r="19" fill="#fff0a8" opacity=".55"/><circle cx="26" cy="40" r="14" fill="#ffe066"/>
    <svg x="6" y="25" width="42" height="23.6" viewBox="0 0 160 90">${ISLAND_PARTS}</svg>
    <path d="M0 47h100v53H0z" fill="#58d3c1"/>
    <path d="M0 58q8 5 16 0t16 0 16 0 16 0 16 0 16 0 16 0v42H0z" fill="#25b0ad"/>
    <path d="M-6 72q9 6 18 0t18 0 18 0 18 0 18 0 18 0v30H-6z" fill="#128a9c"/>
    <g transform="translate(58 78)">
      <g stroke="#8c4526" stroke-width="5" stroke-linecap="round">${SPOKES.map((turn) => `<path d="M0-34V34" transform="rotate(${turn + 22.5})"/>`).join('')}</g>
      <circle r="23" fill="none" stroke="#c9713a" stroke-width="8"/><circle r="23" fill="none" stroke="#ffc93c" stroke-width="1.8"/>
      <circle r="8" fill="#ffc93c"/><circle r="3.5" fill="#e39f4b"/>
    </g>
    <svg x="37" y="9" width="42" height="52" viewBox="0 0 84 104">${PARROT_TAIL}${PARROT_PARTS}</svg>
  </svg>
</div>`

/* ── the route ─────────────────────────────────────────────────────── */

/** The marks of one leg. The last one is not drawn: a landmark or the island stands there. */
const stops = (/** @type {number} */ steps) =>
  Array.from({ length: Math.max(0, steps - 1) }, (_, index) =>
    h('span', { class: 'route__stop', style: { '--at': (index + 1) / steps } }),
  )

/**
 * The whole voyage as one straight line: a leg for each stage, a landmark after each, the island at
 * the end. How many steps the later legs have is not known yet, so they are drawn like the first.
 * @param {import('../../types.js').SceneRefs} refs
 * @param {number} groups
 * @param {number} steps
 */
export function setRoute(refs, groups, steps) {
  refs.route.style.setProperty('--legs', String(groups))
  refs.legs.replaceChildren(
    ...Array.from({ length: groups }, (_, index) =>
      h('span', { class: 'route__leg', style: { '--leg-at': index, '--steps': steps } }, ...stops(steps)),
    ),
  )
  refs.landmarks.replaceChildren(
    ...Array.from({ length: Math.max(0, groups - 1) }, (_, index) =>
      h(
        'span',
        { class: 'route__landmark', style: { '--leg-at': index + 1 } },
        h('span', { class: 'route__picture', html: landmarkArt(index) }),
      ),
    ),
  )
}

/**
 * The leg in play gets its own number of marks.
 * @param {import('../../types.js').SceneRefs} refs
 * @param {number} group
 * @param {number} steps
 */
export function setLeg(refs, group, steps) {
  const leg = /** @type {HTMLElement | undefined} */ (refs.legs.children[group])
  if (!leg) return
  leg.style.setProperty('--steps', String(steps))
  leg.replaceChildren(...stops(steps))
}

/* ── putting it together ───────────────────────────────────────────── */

/**
 * Draw the sea and the ship. Returns the pieces the timelines move.
 * @param {HTMLElement} scene
 */
export function buildScene(scene) {
  /** @param {string} name @param {string} html @param {string} [extra] */
  const piece = (name, html, extra = '') => h('div', { class: `voyage__${name} ${extra}`.trim(), html })
  /** A row of waves: its place, the swell the timelines move, the rocking of the stylesheet. @param {number} row @param {string} body @param {string} foam @param {boolean} [rocks] */
  const wave = (row, body, foam, rocks = false) =>
    h(
      'div',
      { class: `voyage__wave voyage__wave--${row}`, style: { '--crest': crest(body, foam), '--body': body } },
      h('div', { class: 'voyage__swell' }, h('div', { class: `voyage__water${rocks ? ' ambient' : ''}` })),
    )

  const island = piece('island', `<svg viewBox="0 0 160 90" aria-hidden="true">${ISLAND_PARTS}</svg>`)
  const passing = piece('passing', '')
  const obstacle = h('div', { class: 'voyage__obstacle' })
  const haze = h(
    'div',
    { class: 'voyage__haze' },
    ...Array.from({ length: 3 }, () => h('span', { class: 'voyage__puff' })),
  )
  const stand = h('div', { class: 'voyage__stand', data: { side: 'ahead' } }, obstacle, haze)

  const chestLid = piece('chest-lid', CHEST_LID)
  const chestGold = piece('chest-gold', GOLD)
  const loot = Array.from({ length: 9 }, (_, index) => piece('loot', TREASURES[index % TREASURES.length]))
  const chest = h('div', { class: 'voyage__chest' }, chestLid, chestGold, ...loot, piece('chest-body', CHEST_BODY))
  const anchor = h('div', { class: 'voyage__anchor' }, icon(anchorIcon))
  const anchorSplash = piece('anchor-splash', SPLASH)

  const view = h(
    'div',
    { class: 'voyage__view' },
    layer('sun', 0.08, h('div', { class: 'voyage__sun' })),
    layer('clouds', 0.18, piece('cloud', CLOUD, 'voyage__cloud--1'), piece('cloud', CLOUD, 'voyage__cloud--2')),
    layer('horizon', { depth: 0.3, ground: true }, island, h('div', { class: 'voyage__sea' }), passing),
    layer('far-waves', { depth: 0.45, ground: true }, wave(1, '#4fcdbd', '#a6f2e2'), wave(2, '#2fb9b3', '#8ff0df')),
    layer('middle', { depth: 0.6, ground: true }, stand, chest, anchor, anchorSplash),
    layer(
      'near-waves',
      { depth: 0.8, ground: true },
      wave(3, '#1ba0a8', '#74e3d8', true),
      wave(4, '#0f8196', '#4fcdcb', true),
    ),
  )

  // The parrot is moved by the timelines in one box and breathes in another.
  const parrot = h('div', { class: 'voyage__parrot' }, h('div', { class: 'voyage__breath ambient', html: PARROT }))
  const drips = Array.from({ length: 6 }, () => piece('drip', DROP))
  const perch = h(
    'div',
    { class: 'voyage__perch' },
    piece('barrel', `<svg viewBox="0 0 40 48" aria-hidden="true">${BARREL}<ellipse cx="20" cy="4" rx="14" ry="3.6" fill="#e2a366"/></svg>`),
    parrot,
    ...drips,
  )
  const compass = piece('compass', COMPASS)
  const splash = piece('splash', SPLASH)
  const drops = Array.from({ length: 8 }, () => piece('drop', DROP))
  const ship = h(
    'div',
    { class: 'voyage__ship' },
    layer(
      'deck',
      { depth: 1.1, ground: true },
      piece('spar', SPAR),
      splash,
      piece('deck', DECK),
      compass,
      perch,
      h('div', { class: 'voyage__spray' }, ...drops),
    ),
  )

  const legs = h('div', { class: 'route__legs' })
  const landmarks = h('div', { class: 'route__landmarks' })
  const sailed = h('div', { class: 'route__sailed' })
  const boat = h('div', { class: 'route__boat', html: BOAT })
  // As wide as the line, so that moving it by a percent moves the boat by a percent of the way.
  const carrier = h('div', { class: 'route__carrier' }, boat)
  const goal = h('div', {
    class: 'route__island',
    html: `<svg viewBox="0 0 160 90" aria-hidden="true">${ISLAND_PARTS}</svg>`,
  })
  const route = h(
    'div',
    { class: 'route' },
    h('div', { class: 'route__track' }, legs, sailed, landmarks, goal, carrier),
  )

  scene.classList.add('scene', 'scene--voyage')
  scene.append(h('div', { class: 'voyage', attrs: { 'aria-hidden': 'true' } }, view, ship, route))

  const find = (/** @type {string} */ selector) => /** @type {SVGElement} */ (parrot.querySelector(selector))
  return {
    scene,
    view,
    ship,
    island,
    passing,
    stand,
    obstacle,
    puffs: /** @type {HTMLElement[]} */ ([...haze.children]),
    swells: /** @type {HTMLElement[]} */ ([...view.querySelectorAll('.voyage__swell')]),
    chest,
    chestLid,
    chestGold,
    loot,
    anchor,
    anchorSplash,
    parrot,
    head: find('.parrot__head'),
    jaw: find('.parrot__jaw'),
    eye: find('.parrot__eye'),
    wingLeft: find('.parrot__wing--left'),
    wingRight: find('.parrot__wing--right'),
    drips,
    needle: /** @type {SVGElement} */ (compass.querySelector('.compass__needle')),
    splash,
    drops,
    route,
    legs,
    landmarks,
    sailed,
    boat,
    carrier,
    goal,
  }
}
