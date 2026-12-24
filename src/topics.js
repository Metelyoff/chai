import compassIcon from '~icons/fluent-emoji-flat/compass'
import numbersIcon from '~icons/fluent-emoji-flat/input-numbers'

/**
 * Menu sections, in the order they are shown. A lesson joins a section through its `topic`.
 * @type {import('./kit/types.js').Topic[]}
 */
export const TOPICS = [
  { id: 'numbers', title: 'topicNumbers', icon: numbersIcon },
  { id: 'directions', title: 'topicDirections', icon: compassIcon },
]
