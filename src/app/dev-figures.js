import { h } from '../engine/dom.js'
import { figurePicture } from '../kit/figure-picture.js'
import { SMALLEST, checkFigure, figuresOf } from '../kit/figures.js'
import { frames } from '../kit/flow/frames.js'

/**
 * Development only: every figure of the kit as it will be joined, with what is wrong with it and
 * how the smallest phone cuts it into frames.
 *
 * @param {HTMLElement} root
 * @returns {() => void} leave
 */
export function showFigures(root) {
  const cards = figuresOf().map((figure) => {
    const problems = checkFigure(figure)
    const cuts = SMALLEST.boxes.map(
      (box) =>
        `${box.width} × ${box.height}: ` +
        frames(figure.points, [box], SMALLEST.star)
          .map((run) => (run.length === 1 ? `${run[0] + 1}` : `${run[0] + 1}–${run[run.length - 1] + 1}`))
          .join(' | '),
    )
    return h(
      'figure',
      { class: 'dev-figure', data: { figure: figure.id } },
      h('div', { class: 'dev-figure__views' }, h('div', { html: figurePicture(figure) }), h('div', { html: figurePicture(figure, { art: false, numbers: false }) })),
      h(
        'figcaption',
        {},
        h('strong', { text: `${figure.id} · ${figure.group} · ${figure.points.length} points` }),
        h('span', { text: ` ${figure.names.uk} / ${figure.names.en} / ${figure.names.cs}` }),
        h('pre', { text: ['frames on the smallest phone', ...cuts, ...problems.map((problem) => `✗ ${problem}`)].join('\n') }),
      ),
    )
  })

  const page = h(
    'div',
    { class: 'dev' },
    h('h1', { text: 'Figures' }),
    h('a', { text: '← showcase', attrs: { href: '#/dev' } }),
    h('div', { class: 'dev-figures' }, ...cards),
  )
  root.replaceChildren(page)
  return () => page.remove()
}
