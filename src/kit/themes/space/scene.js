import alienIcon from '~icons/fluent-emoji-flat/alien'
import planetIcon from '~icons/fluent-emoji-flat/ringed-planet'
import rocketIcon from '~icons/fluent-emoji-flat/rocket'
import { h, icon } from '../../../engine/dom.js'
import { layer } from '../../ui/layer.js'

/*
 * A launch site on a small moon. Our own flat shapes for the ground, the pad and the flame;
 * the rocket, the planets and the little alien come from Fluent Emoji.
 *
 * The picture has depth (see `layer`): the stars far away, the ringed planet nearer, and the moon
 * with all that stands on it up close. The row of planets reached counts, so it stands still.
 */

const GROUND = `<svg viewBox="0 0 400 80" preserveAspectRatio="none" aria-hidden="true">
  <path d="M0 26 Q90 0 200 18 T400 12 V80 H0Z" fill="#8d86d9"/>
  <path d="M0 44 Q120 24 230 40 T400 34 V80 H0Z" fill="#a9a3ea"/>
  <ellipse cx="70" cy="58" rx="22" ry="6" fill="#8d86d9"/>
  <ellipse cx="318" cy="62" rx="30" ry="7" fill="#8d86d9"/>
  <ellipse cx="205" cy="68" rx="14" ry="4" fill="#8d86d9"/>
</svg>`

const PAD = `<svg viewBox="0 0 120 26" aria-hidden="true">
  <path d="M14 26 L26 8 H94 L106 26Z" fill="#4b4594"/>
  <rect x="18" y="2" width="84" height="9" rx="4.5" fill="#ffc93c"/>
  <rect x="30" y="2" width="10" height="9" fill="#2a245f"/>
  <rect x="55" y="2" width="10" height="9" fill="#2a245f"/>
  <rect x="80" y="2" width="10" height="9" fill="#2a245f"/>
</svg>`

const FLAME = `<svg viewBox="0 0 40 60" aria-hidden="true">
  <path d="M20 60 C4 40 4 20 20 0 C36 20 36 40 20 60Z" fill="#ff8a3c"/>
  <path d="M20 50 C11 36 12 22 20 10 C28 22 29 36 20 50Z" fill="#ffd84d"/>
</svg>`

/** Where the stars sit, in percent of the scene: fixed, so the sky is the same every time. */
const STARS = [
  [8, 30], [17, 58], [26, 22], [34, 44], [43, 12], [52, 36], [61, 20], [70, 50], [79, 28], [88, 46], [93, 16], [13, 12],
]

/** The rocket with its flame. @param {string} [extra] */
function shipMarkup(extra = '') {
  return `<div class="ship ${extra}">
    <span class="ship__flame">${FLAME}</span>
    <span class="icon ship__body">${rocketIcon}</span>
  </div>`
}

/** The picture on the menu card. */
export const cover = `<div class="cover cover--space">
  <span class="icon cover__planet">${planetIcon}</span>
  ${shipMarkup('ship--cover')}
</div>`

/**
 * Fill a row with `count` marks, dim until lit.
 * @param {HTMLElement} row
 * @param {number} count
 * @param {string} [svg] a picture for each mark; a plain cell without it
 */
export function setMarks(row, count, svg) {
  row.replaceChildren(
    ...Array.from({ length: count }, () => (svg ? h('span', { class: 'mark' }, icon(svg)) : h('span', { class: 'mark' }))),
  )
}

/**
 * Draw the launch site. Returns the pieces the timelines move.
 * @param {HTMLElement} scene
 */
export function buildScene(scene) {
  const planets = h('div', { class: 'planets' })
  const gauge = h('div', { class: 'gauge' })
  const shipBox = h('div', { class: 'ship-box', html: shipMarkup() })
  const buddy = h('div', { class: 'buddy' }, h('div', { class: 'buddy__body ambient' }, icon(alienIcon)))
  const sky = h(
    'div',
    { class: 'sky', attrs: { 'aria-hidden': 'true' } },
    ...STARS.map(([x, y], i) =>
      h('span', { class: `twinkle ambient${i % 3 === 0 ? ' twinkle--big' : ''}`, style: { left: `${x}%`, top: `${y}%` } }),
    ),
  )

  scene.classList.add('scene', 'scene--space')
  scene.append(
    // Under the layers: the rocket flies up over it.
    planets,
    layer('stars', 0.15, sky),
    layer('planet', 0.35, icon(planetIcon, 'far-planet')),
    layer(
      'moon',
      { depth: 0.9, ground: true },
      h('div', { class: 'ground', html: GROUND }),
      h('div', { class: 'pad', html: PAD }),
      gauge,
      shipBox,
      buddy,
    ),
  )

  return {
    scene,
    planets,
    gauge,
    ship: /** @type {HTMLElement} */ (shipBox.querySelector('.ship')),
    flame: /** @type {HTMLElement} */ (shipBox.querySelector('.ship__flame')),
    buddy,
    planetIcon,
  }
}
