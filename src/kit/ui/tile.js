import { h } from '../../engine/dom.js'

/**
 * An answer button. The button itself is the whole grid cell (a big target for a small finger);
 * the visible shape inside it is skinned by the theme through CSS.
 *
 * @param {import('../types.js').ContentItem} item
 */
export function createTile(item) {
  return h(
    'button',
    {
      class: 'tile',
      attrs: { type: 'button' },
      data: { value: item.id, wide: item.glyph.length > 1 ? '' : undefined },
    },
    // `leans`: the face knows which way the picture leans, for a theme whose tiles catch the light.
    h('span', { class: 'tile__face leans', text: item.glyph }),
  )
}

/**
 * A grid of tiles. CSS picks the rows and columns from `data-count` and the shape of the board.
 *
 * @param {import('../types.js').ContentItem[]} items in the order they should appear
 * @returns {{ grid: HTMLElement, tiles: Map<import('../types.js').ItemId, HTMLElement> }}
 */
export function createTiles(items) {
  const grid = h('div', { class: 'tiles', data: { count: items.length } })
  /** @type {Map<import('../types.js').ItemId, HTMLElement>} */
  const tiles = new Map()
  for (const item of items) {
    const tile = createTile(item)
    tiles.set(item.id, tile)
    grid.append(tile)
  }
  return { grid, tiles }
}
