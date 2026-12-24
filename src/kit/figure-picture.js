/**
 * The picture of a figure as a part of a bigger SVG whose view box is the field: it fills the whole
 * 100 × 100, whatever size its own markup asks for.
 * @param {string} art SVG markup, as a figure has it
 * @param {string} [attrs] more attributes for its root, starting with a space
 */
export function fitArt(art, attrs = '') {
  return art.replace(/<svg([^>]*)>/, (_, own) => {
    const kept = String(own).replace(/\s(?:width|height|x|y)="[^"]*"/g, '')
    return `<svg${kept} x="0" y="0" width="100" height="100"${attrs}>`
  })
}

/**
 * A figure as one SVG picture, for the pages and tools where people look at figures: the showcase
 * and `npm run figure`. The game draws its own stars and lines.
 *
 * @param {import('./types.js').Figure} figure
 * @param {object} [show]
 * @param {boolean} [show.art] the finished picture, pale, under everything (default true)
 * @param {boolean} [show.lines] the lines between the points (default true)
 * @param {boolean} [show.numbers] the points with their numbers (default true); false leaves dots
 * @param {boolean} [show.grid] the field's coordinates every 10 units (default false)
 * @returns {string} SVG markup with a 100 × 100 view box and a margin for the labels
 */
export function figurePicture(figure, { art = true, lines = true, numbers = true, grid = false } = {}) {
  const points = figure.points
  /** @type {string[]} */
  const out = []
  out.push('<rect x="0" y="0" width="100" height="100" fill="#0e2a47"/>')

  if (grid) {
    for (let at = 0; at <= 100; at += 10) {
      const bold = at % 50 === 0
      const stroke = `stroke="#fff" stroke-opacity="${bold ? 0.5 : 0.22}" stroke-width="0.2"`
      out.push(`<line x1="${at}" y1="0" x2="${at}" y2="100" ${stroke}/>`)
      out.push(`<line x1="0" y1="${at}" x2="100" y2="${at}" ${stroke}/>`)
      out.push(`<text x="${at}" y="-1.5" font-size="3" text-anchor="middle" fill="#333">${at}</text>`)
      out.push(`<text x="-1.5" y="${at + 1}" font-size="3" text-anchor="end" fill="#333">${at}</text>`)
    }
  }

  if (art) {
    out.push(fitArt(figure.art, ` opacity="${lines || numbers ? 0.45 : 1}"`))
  }

  if (lines) {
    const path = points.map(([x, y], index) => `${index === 0 ? 'M' : 'L'}${x} ${y}`).join(' ')
    out.push(
      `<path d="${path}${figure.closed ? ' Z' : ''}" fill="none" stroke="#ffe07a" stroke-width="1.1" ` +
        'stroke-linejoin="round" stroke-linecap="round"/>',
    )
  }

  points.forEach(([x, y], index) => {
    if (!numbers) {
      out.push(`<circle cx="${x}" cy="${y}" r="1.6" fill="#fff"/>`)
      return
    }
    out.push(`<circle cx="${x}" cy="${y}" r="3.4" fill="#ffc93c" stroke="#12314a" stroke-width="0.4"/>`)
    out.push(
      `<text x="${x}" y="${y + 1.25}" font-size="3.6" font-weight="900" text-anchor="middle" fill="#12314a">${index + 1}</text>`,
    )
  })

  return (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-7 -7 114 114" font-family="system-ui, sans-serif">' +
    '<rect x="-7" y="-7" width="114" height="114" fill="#f4fbff"/>' +
    out.join('') +
    '</svg>'
  )
}
