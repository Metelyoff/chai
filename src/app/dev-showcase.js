import { h } from '../engine/dom.js'
import { combos, lessons, problems } from '../engine/registry.js'

/**
 * Development only: every mechanic × theme × content that can work together, one click away.
 * Use it to try a combination before deciding to publish it as a lesson.
 *
 * @param {HTMLElement} root
 * @returns {() => void} leave
 */
export function showShowcase(root) {
  const rows = combos().map(({ mechanic, theme, content, lesson }) => {
    const levels =
      lesson?.levels ??
      [...lessons.values()].find((entry) => entry.mechanic === mechanic.id && entry.content === content.id)
        ?.levels ?? [{}]
    return h(
      'tr',
      {},
      h('td', { text: mechanic.id }),
      h('td', { text: theme.id }),
      h('td', { text: content.id }),
      h('td', { text: lesson ? lesson.id : '—' }),
      h(
        'td',
        {},
        ...levels.map((_, index) =>
          h('a', {
            text: `level ${index + 1}`,
            attrs: { href: `#/dev/${mechanic.id}/${theme.id}/${content.id}/${index}` },
          }),
        ),
      ),
    )
  })

  const page = h(
    'div',
    { class: 'dev' },
    h('h1', { text: 'Showcase: mechanic × theme × content' }),
    h('a', { text: '← menu', attrs: { href: '#/' } }),
    // The listening page exists on the dev server only (the showcase is also in test mode).
    import.meta.env.DEV && h('a', { text: 'voice →', attrs: { href: '#/dev/voice' } }),
    h('a', { text: 'figures →', attrs: { href: '#/dev/figures' } }),
    problems.length > 0 && h('pre', { text: problems.join('\n') }),
    h(
      'table',
      {},
      h(
        'thead',
        {},
        h(
          'tr',
          {},
          ...['mechanic', 'theme', 'content', 'published as', 'play'].map((text) => h('th', { text })),
        ),
      ),
      h('tbody', {}, ...rows),
    ),
  )
  root.replaceChildren(page)
  return () => page.remove()
}
