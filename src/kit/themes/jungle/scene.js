import bananaIcon from '~icons/fluent-emoji-flat/banana'
import flowerIcon from '~icons/fluent-emoji-flat/hibiscus'
import monkeyIcon from '~icons/fluent-emoji-flat/monkey'
import palmIcon from '~icons/fluent-emoji-flat/palm-tree'
import { h, icon } from '../../../engine/dom.js'

/*
 * A clearing in the jungle. Our own flat shapes for the hills and the big leaves;
 * the monkey, the palms, the bananas and the flowers come from Fluent Emoji.
 */

const HILLS = `<svg viewBox="0 0 400 100" preserveAspectRatio="none" aria-hidden="true">
  <path d="M0 40 Q70 4 150 30 T300 22 T400 34 V100 H0Z" fill="#2f9e4f"/>
  <path d="M0 62 Q110 36 220 58 T400 50 V100 H0Z" fill="#57c46a"/>
</svg>`

const LEAF = `<svg viewBox="0 0 100 60" aria-hidden="true">
  <path d="M2 58 C10 10 60 -6 98 6 C92 44 50 66 2 58Z" fill="#1f8a43"/>
  <path d="M6 56 C34 40 62 24 94 8" fill="none" stroke="#167036" stroke-width="3" stroke-linecap="round"/>
</svg>`

/** The picture on the menu card. */
export const cover = `<div class="cover cover--jungle">
  <span class="icon cover__palm">${palmIcon}</span>
  <span class="icon cover__monkey">${monkeyIcon}</span>
  <span class="icon cover__banana">${bananaIcon}</span>
</div>`

/**
 * Fill a row with `count` pictures, dim until lit.
 * @param {HTMLElement} row
 * @param {number} count
 * @param {string} svg
 */
export function setMarks(row, count, svg) {
  row.dataset.count = String(count)
  row.replaceChildren(...Array.from({ length: count }, () => h('span', { class: 'mark' }, icon(svg))))
}

/**
 * Lay the places of a meal: `count` bananas in rows of five. A meal of more than two rows tells
 * the style how many rows it has, so that the bananas can shrink and stay clear of the buttons.
 * @param {HTMLElement} row
 * @param {number} count
 * @param {string} svg
 */
export function setMeal(row, count, svg) {
  setMarks(row, count, svg)
  if (count > 10) row.dataset.rows = String(Math.ceil(count / 5))
  else delete row.dataset.rows
  row.style.setProperty('--rows', String(Math.ceil(count / 5)))
}

/**
 * Draw the clearing. Returns the pieces the timelines move.
 * @param {HTMLElement} scene
 */
export function buildScene(scene) {
  const flowers = h('div', { class: 'flowers' })
  const snacks = h('div', { class: 'snacks' })
  const monkey = h('div', { class: 'monkey' }, h('div', { class: 'monkey__body ambient' }, icon(monkeyIcon)))

  scene.classList.add('scene', 'scene--jungle')
  scene.append(
    h('div', { class: 'sun' }),
    icon(palmIcon, 'palm palm--left'),
    icon(palmIcon, 'palm palm--right'),
    h('div', { class: 'hills', html: HILLS }),
    h('div', { class: 'leaf leaf--left ambient', html: LEAF }),
    h('div', { class: 'leaf leaf--right ambient', html: LEAF }),
    flowers,
    snacks,
    monkey,
  )

  return { scene, flowers, snacks, monkey, bananaIcon, flowerIcon }
}
