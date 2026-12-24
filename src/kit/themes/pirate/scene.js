import coinIcon from '~icons/fluent-emoji-flat/coin'
import coralIcon from '~icons/fluent-emoji-flat/coral'
import gemIcon from '~icons/fluent-emoji-flat/gem-stone'
import octopusIcon from '~icons/fluent-emoji-flat/octopus'
import shellIcon from '~icons/fluent-emoji-flat/spiral-shell'
import { h, icon } from '../../../engine/dom.js'
import { layer } from '../../ui/layer.js'

/*
 * Our own drawings, in the flat style of the emoji set: solid fills, no outlines.
 * The chest is two pieces so the lid can swing open.
 *
 * The picture has depth (see `layer`): the light from above far away, then the bubbles, the weeds,
 * and the seabed with the chest and the octopus up close. The row of loot counts the chests, so it
 * stands still; the gem that flies to it measures its way at the moment it leaves.
 */

const LID = `<svg viewBox="0 0 200 84" xmlns="http://www.w3.org/2000/svg">
  <path fill="#a8622f" d="M8 84V46C8 24 26 6 48 6h104c22 0 40 18 40 40v38z"/>
  <path fill="#c27a3e" d="M48 6h104c22 0 40 18 40 40v4H8v-4C8 24 26 6 48 6z"/>
  <rect fill="#f6c544" x="52" y="6" width="18" height="78"/>
  <rect fill="#f6c544" x="130" y="6" width="18" height="78"/>
  <rect fill="#e0a92b" x="8" y="72" width="184" height="12"/>
</svg>`

const BODY = `<svg viewBox="0 0 200 96" xmlns="http://www.w3.org/2000/svg">
  <path fill="#96552a" d="M8 0h184v80c0 9-7 16-16 16H24c-9 0-16-7-16-16z"/>
  <rect fill="#7f4521" x="8" y="36" width="184" height="5"/>
  <rect fill="#7f4521" x="8" y="66" width="184" height="5"/>
  <rect fill="#f6c544" x="52" y="0" width="18" height="96"/>
  <rect fill="#f6c544" x="130" y="0" width="18" height="96"/>
  <rect fill="#e0a92b" x="8" y="0" width="184" height="12"/>
</svg>`

const HAT = `<svg viewBox="0 0 64 40" xmlns="http://www.w3.org/2000/svg">
  <path fill="#1d2b3a" d="M4 33c9-4 14-21 28-27 14 6 19 23 28 27-11 6-45 6-56 0z"/>
  <path fill="#f6c544" d="M5 32c12 5 42 5 54 0l1 3c-12 6-44 6-56 0z"/>
  <circle fill="#f4fbff" cx="32" cy="19" r="5"/>
</svg>`

const WEED = `<svg viewBox="0 0 60 120" xmlns="http://www.w3.org/2000/svg">
  <path fill="#1f9e7d" d="M30 120C18 96 40 84 28 62S40 30 30 4c14 22 0 38 10 58s-8 36-2 58z"/>
  <path fill="#34c79a" d="M14 120c-8-20 8-30 0-48s6-26 2-40c12 16 2 28 8 44s-4 28-2 44z"/>
</svg>`

const SAND = `<svg viewBox="0 0 400 60" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
  <path fill="#f2d7a0" d="M0 22c50-18 100-18 150-6s110 14 160 2 70-10 90-4v46H0z"/>
  <path fill="#e6c487" d="M0 46c60-10 120-8 200 0s140 6 200-2v16H0z"/>
</svg>`

/** The chest as markup, for the scene and for the menu card. */
export function chestMarkup() {
  return `<div class="chest">
    <div class="chest__glow"></div>
    <div class="chest__treasure">
      <span class="icon">${coinIcon}</span><span class="icon">${gemIcon}</span><span class="icon">${coinIcon}</span>
    </div>
    <div class="chest__body">${BODY}<div class="chest__lock"></div></div>
    <div class="chest__lid">${LID}</div>
  </div>`
}

/** The octopus in a pirate hat, as markup. */
export function mascotMarkup() {
  return `<div class="mascot"><div class="mascot__body ambient">
    <span class="icon mascot__animal">${octopusIcon}</span>
    <span class="icon mascot__hat">${HAT}</span>
  </div></div>`
}

/** The picture on the menu card. */
export const cover = `<div class="cover cover--pirate">${chestMarkup()}${mascotMarkup()}</div>`

/**
 * Draw the cove. Returns the pieces the timelines move.
 * @param {HTMLElement} scene
 */
export function buildScene(scene) {
  const loot = h('div', { class: 'loot' })
  const chestBox = h('div', { class: 'chest-box', html: chestMarkup() })
  const flyingGem = h('div', { class: 'flying-gem' }, icon(gemIcon))
  const mascotBox = h('div', { class: 'mascot-box', html: mascotMarkup() })
  const coins = h(
    'div',
    { class: 'coin-burst', attrs: { 'aria-hidden': 'true' } },
    ...Array.from({ length: 7 }, () => icon(coinIcon, 'coin-burst__coin')),
  )
  const bubbles = h(
    'div',
    { class: 'bubbles', attrs: { 'aria-hidden': 'true' } },
    ...Array.from({ length: 5 }, () => h('span', { class: 'bubble ambient' })),
  )

  scene.classList.add('scene', 'scene--pirate')
  scene.append(
    // Under the layers: the gem lands on top of it.
    loot,
    layer('light', 0.15, h('div', { class: 'ray ray--1' }), h('div', { class: 'ray ray--2' })),
    layer('bubbles', 0.3, bubbles),
    layer(
      'weeds',
      { depth: 0.5, ground: true },
      h('div', { class: 'weed weed--left ambient', html: WEED }),
      h('div', { class: 'weed weed--right ambient', html: WEED }),
    ),
    layer(
      'seabed',
      { depth: 0.9, ground: true },
      h('div', { class: 'sand', html: SAND }),
      icon(coralIcon, 'prop prop--coral'),
      icon(shellIcon, 'prop prop--shell'),
      chestBox,
      coins,
      flyingGem,
      mascotBox,
    ),
  )

  const find = (/** @type {string} */ selector) => /** @type {HTMLElement} */ (chestBox.querySelector(selector))
  return {
    scene,
    loot,
    chest: find('.chest'),
    lid: find('.chest__lid'),
    lock: find('.chest__lock'),
    treasure: find('.chest__treasure'),
    glow: find('.chest__glow'),
    coins: /** @type {HTMLElement[]} */ ([...coins.children]),
    flyingGem,
    mascot: /** @type {HTMLElement} */ (mascotBox.querySelector('.mascot')),
    gemIcon,
  }
}
