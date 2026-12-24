import { describe, expect, it } from 'vitest'
import { LANG_IDS } from '../../src/engine/i18n.js'
import * as registry from '../../src/engine/registry.js'
import { sentenceId, splitSentences } from '../../src/engine/sentences.js'
import { figures as gameFigures } from '../../src/kit/figures.js'
import { gameLines, gameSources, spokenLines } from '../../src/kit/voice-lines.js'
import { SPOKEN, STRINGS } from '../../src/strings.js'
import { TOPICS } from '../../src/topics.js'

/** @typedef {import('../../src/kit/types.js').Lang} Lang */

/** The same text in the three languages, told apart by a prefix. @param {string} text */
const all = (text) => ({ uk: text, en: text, cs: text })

const contents = [{ id: 'pets', items: [{ names: all('cat') }, { names: all('dog') }] }]

/** A mechanic that teaches any short set and may say every phrase. */
const tap = { id: 'tap', supports: () => true }

/** @param {Partial<Parameters<typeof spokenLines>[0]>} input */
const lines = (input) => spokenLines({ strings: {}, spoken: {}, contents: [], themes: [], mechanics: [tap], ...input })

/** @param {ReturnType<typeof lines>} result */
const texts = (result) => result.en.map((line) => line.text)

describe('spokenLines', () => {
  it('gives every language its own list', () => {
    const result = lines({ strings: { hi: { uk: 'Привіт!', en: 'Hi!', cs: 'Ahoj!' } }, spoken: { hi: 'cheer' } })
    expect(Object.keys(result)).toEqual([...LANG_IDS])
    expect(result.uk).toEqual([{ id: sentenceId('Привіт!'), lang: 'uk', text: 'Привіт!', tone: 'cheer', from: ['hi'] }])
    expect(result.cs[0].text).toBe('Ahoj!')
  })

  it('says only the phrases listed as spoken', () => {
    expect(texts(lines({ strings: { a: all('A.'), b: all('B.') }, spoken: { b: 'task' } }))).toEqual(['B.'])
  })

  it('cuts phrases and every variant of a list into sentences', () => {
    const result = lines({ strings: { a: all('One. Two!'), b: { uk: [], en: ['Yay!', 'Wow!'], cs: [] } }, spoken: { a: 'task', b: 'cheer' } })
    expect(texts(result)).toEqual(['One.', 'Two!', 'Yay!', 'Wow!'])
  })

  it('says a sentence with a changing word once per item of every content', () => {
    const more = [...contents, { id: 'toys', items: [{ names: all('ball') }] }]
    const result = lines({ strings: { a: all('Look. Find {name}!') }, spoken: { a: 'task' }, contents: more })
    expect(texts(result).slice(0, 4)).toEqual(['Look.', 'Find cat!', 'Find dog!', 'Find ball!'])
  })

  it('says a short set only in the sentences of the mechanics that can teach it', () => {
    const strings = { a: all('Find {name}.'), b: all('Now {name}.') }
    const mechanics = [
      { id: 'tap', speaks: ['a'], supports: () => true },
      { id: 'row', speaks: ['b'], supports: () => false },
    ]
    const result = lines({ strings, spoken: { a: 'task', b: 'task' }, contents, mechanics })
    expect(texts(result)).toEqual(['Find cat.', 'Find dog.', 'cat', 'dog'])
  })

  it('refuses a sentence with two changing words, naming the phrase and the language', () => {
    const strings = { swap: { uk: 'Так.', en: 'This is {got}, find {want}.', cs: 'Ano.' } }
    expect(() => lines({ strings, spoken: { swap: 'hint' }, contents })).toThrow(/swap.*en/)
  })

  it('adds every item name as a line to count with', () => {
    const result = lines({ contents })
    expect(result.en.map(({ text, tone, from }) => ({ text, tone, from }))).toEqual([
      { text: 'cat', tone: 'count', from: ['pets.cat'] },
      { text: 'dog', tone: 'count', from: ['pets.dog'] },
    ])
  })

  it('takes theme phrases, cut into sentences, with the tone of their moment', () => {
    const themes = [{ id: 'sea', phrases: { intro: all('Dive! Swim.'), groupDone: all('Done!'), win: all('Won!') } }]
    expect(lines({ themes }).en.map(({ text, tone, from }) => [text, tone, from[0]])).toEqual([
      ['Dive!', 'invite', 'sea.intro'],
      ['Swim.', 'invite', 'sea.intro'],
      ['Done!', 'cheer', 'sea.groupDone'],
      ['Won!', 'cheer', 'sea.win'],
    ])
  })

  it('keeps one line per text and remembers every source', () => {
    const themes = [{ id: 'sea', phrases: { intro: all('Go!'), groupDone: all('Yes!'), win: all('Yes!') } }]
    const result = lines({ strings: { a: all('Yes! Yes!') }, spoken: { a: 'cheer' }, themes })
    expect(texts(result)).toEqual(['Yes!', 'Go!'])
    expect(result.en[0].from).toEqual(['a', 'sea.groupDone', 'sea.win'])
  })

  it('refuses one text with two tones', () => {
    const strings = { a: all('Go!'), b: all('Go!') }
    expect(() => lines({ strings, spoken: { a: 'task', b: 'cheer' } })).toThrow(/Go!.*task.*cheer/)
  })

  it('orders phrases as listed, then themes, then bare names', () => {
    const themes = [{ id: 'sea', phrases: { intro: all('In.'), groupDone: all('Mid.'), win: all('Out.') } }]
    const strings = { a: all('Find {name}.'), b: all('Now.') }
    const result = lines({ strings, spoken: { b: 'task', a: 'task' }, contents, themes })
    expect(texts(result)).toEqual(['Now.', 'Find cat.', 'Find dog.', 'In.', 'Mid.', 'Out.', 'cat', 'dog'])
  })

  it('names a spoken phrase that does not exist', () => {
    expect(() => lines({ spoken: { ghost: 'task' } })).toThrow(/ghost/)
  })
})

describe('a long content set', () => {
  const strings = {
    find: all('Find {name}.'),
    next: all('Now {name}.'),
    hint: all('This is {got}. We want {want}.'),
  }
  const spoken = /** @type {const} */ ({ find: 'task', next: 'task', hint: 'hint' })
  const stars = { id: 'stars', long: true, items: [{ names: all('sun') }] }

  /**
   * A mechanic made for long sets.
   * @param {{ id?: string, speaks?: string[], supports?: (content: { id: string }) => boolean }} [extra]
   */
  const join = (extra = {}) => ({ id: 'join', long: true, supports: () => true, ...extra })

  /** The sentences that say "sun" inside them. @param {Parameters<typeof lines>[0]['mechanics']} [mechanics] */
  const sunny = (mechanics) =>
    texts(lines({ strings, spoken, contents: [stars], mechanics })).filter(
      (text) => text !== 'sun' && text.includes('sun'),
    )

  it('is said in the sentences its mechanic lists, and in no other', () => {
    expect(sunny([join({ speaks: ['next'] })])).toEqual(['Now sun.'])
  })

  it('is said in every sentence of a listed phrase', () => {
    expect(sunny([join({ speaks: ['hint'] })])).toEqual(['This is sun.', 'We want sun.'])
  })

  it('is said in every sentence by a mechanic that does not list what it speaks', () => {
    expect(sunny([join()])).toEqual(['Find sun.', 'Now sun.', 'This is sun.', 'We want sun.'])
  })

  it('is said in no sentence by a mechanic that lists nothing', () => {
    expect(sunny([join({ speaks: [] })])).toEqual([])
  })

  it('gets the sentences of every mechanic that can teach it', () => {
    const mechanics = [join({ speaks: ['find'] }), join({ id: 'trace', speaks: ['next'] })]
    expect(sunny(mechanics)).toEqual(['Find sun.', 'Now sun.'])
  })

  it('gets nothing from a mechanic that is not made for long sets', () => {
    expect(sunny([tap])).toEqual([])
    expect(sunny([{ ...tap, speaks: ['find'] }, join({ speaks: ['next'] })])).toEqual(['Now sun.'])
  })

  it('gets nothing from a mechanic that does not support it, asked about the set itself', () => {
    expect(sunny([join({ supports: (content) => content.id !== 'stars' })])).toEqual([])
    expect(sunny([join({ speaks: ['next'], supports: (content) => content.id === 'stars' })])).toEqual(['Now sun.'])
  })

  it('is said in no sentence when no mechanics are given', () => {
    expect(sunny()).toEqual([])
  })

  it('still gets the bare name of every item', () => {
    expect(lines({ contents: [stars] }).en.map(({ text, tone, from }) => ({ text, tone, from }))).toEqual([
      { text: 'sun', tone: 'count', from: ['stars.sun'] },
    ])
  })

  it('comes after the short sets wherever it is listed, so it never moves their lines', () => {
    const result = lines({ strings, spoken, contents: [stars, ...contents], mechanics: [tap, join({ speaks: ['next'] })] })
    expect(texts(result)).toEqual([
      'Find cat.',
      'Find dog.',
      'Now cat.',
      'Now dog.',
      'Now sun.',
      'This is cat.',
      'This is dog.',
      'We want cat.',
      'We want dog.',
      'cat',
      'dog',
      'sun',
    ])
  })

  it('adds nothing for a name a short set already has', () => {
    const zoo = { id: 'zoo', long: true, items: [{ names: all('cat') }, { names: all('owl') }] }
    const mechanics = [tap, join({ speaks: ['next'] })]
    const result = lines({ strings, spoken, contents: [...contents, zoo], mechanics })
    expect(texts(result)).toEqual([
      ...texts(lines({ strings, spoken, contents })).slice(0, 4),
      'Now owl.',
      ...texts(lines({ strings, spoken, contents })).slice(4),
      'owl',
    ])
    expect(result.en.find((line) => line.text === 'cat')?.from).toEqual(['pets.cat', 'zoo.cat'])
  })
})

describe('figures', () => {
  const fox = { id: 'fox', names: { uk: 'Лисиця!', en: 'A fox!', cs: 'Liška!' } }

  it('adds the name of every figure as one glad line', () => {
    const result = lines({ figures: [fox, { id: 'owl', names: all('An owl!') }] })
    expect(result.en.map(({ text, tone, from }) => ({ text, tone, from }))).toEqual([
      { text: 'A fox!', tone: 'cheer', from: ['figure.fox'] },
      { text: 'An owl!', tone: 'cheer', from: ['figure.owl'] },
    ])
    expect(result.uk[0]).toEqual({
      id: sentenceId('Лисиця!'),
      lang: 'uk',
      text: 'Лисиця!',
      tone: 'cheer',
      from: ['figure.fox'],
    })
  })

  it('refuses a figure name of two sentences, naming the figure and the language', () => {
    const figures = [{ id: 'fox', names: { ...fox.names, en: 'Look! A fox!' } }]
    expect(() => lines({ figures })).toThrow(/fox.*en.*Look! A fox!/)
  })

  it('refuses a figure name with nothing to say', () => {
    const figures = [{ id: 'fox', names: { ...fox.names, cs: ' ' } }]
    expect(() => lines({ figures })).toThrow(/fox.*cs/)
  })

  it('refuses a figure name that a phrase says in another tone', () => {
    expect(() => lines({ strings: { a: all('A fox!') }, spoken: { a: 'task' }, figures: [fox] })).toThrow(
      /A fox!.*task.*cheer/,
    )
  })

  it('says figures after the themes and before the bare names', () => {
    const themes = [{ id: 'sea', phrases: { intro: all('In.'), groupDone: all('Mid.'), win: all('Out.') } }]
    expect(texts(lines({ contents, themes, figures: [fox] }))).toEqual(['In.', 'Mid.', 'Out.', 'A fox!', 'cat', 'dog'])
  })
})

describe('the lines of the game', () => {
  it('can be listed', () => {
    const result = gameLines()
    for (const lang of LANG_IDS) expect(result[lang].length, lang).toBeGreaterThan(0)
  })

  it('speaks only phrases that exist, the topic titles among them', () => {
    for (const key of Object.keys(SPOKEN)) expect(Object.keys(STRINGS), key).toContain(key)
    for (const topic of TOPICS) expect(Object.keys(SPOKEN), topic.id).toContain(topic.title)
  })

  it.each(LANG_IDS)('%s: every line is one non-empty sentence with its own id', (lang) => {
    const list = gameLines()[lang]
    expect(new Set(list.map((line) => line.id)).size).toBe(list.length)
    for (const line of list) {
      expect(line.text.trim().length).toBeGreaterThan(0)
      expect(splitSentences(line.text)).toEqual([line.text])
      expect(line.id).toBe(sentenceId(line.text))
    }
  })

  it('are made of the whole game: its mechanics and its figures too', () => {
    const sources = gameSources()
    expect(sources.contents).toEqual([...registry.contents.values()])
    expect(sources.themes).toEqual([...registry.themes.values()])
    expect(sources.mechanics).toEqual([...registry.mechanics.values()])
    expect(sources.figures).toEqual([...gameFigures.values()])
    expect(gameLines()).toEqual(spokenLines(sources))
  })
})

/*
 * Every sentence is a recording somebody pays for. The whole list grows with each figure and theme,
 * so a part is pinned by what the list loses without it.
 */
describe('what the game costs to record', () => {
  const sources = gameSources()
  const full = gameLines()

  /**
   * The lines that are said only because of what `fewer` leaves out.
   * @param {Lang} lang
   * @param {Partial<ReturnType<typeof gameSources>>} fewer
   */
  const owedTo = (lang, fewer) => {
    const rest = new Set(spokenLines({ ...sources, ...fewer })[lang].map((line) => line.id))
    return full[lang].filter((line) => !rest.has(line.id))
  }

  // Recorded as they stand here: a changed letter is ten recordings made again.
  const TEENS = {
    uk: [
      'одинадцять',
      'дванадцять',
      'тринадцять',
      'чотирнадцять',
      "п'ятнадцять",
      'шістнадцять',
      'сімнадцять',
      'вісімнадцять',
      "дев'ятнадцять",
      'двадцять',
    ],
    en: [
      'eleven',
      'twelve',
      'thirteen',
      'fourteen',
      'fifteen',
      'sixteen',
      'seventeen',
      'eighteen',
      'nineteen',
      'twenty',
    ],
    cs: [
      'jedenáct',
      'dvanáct',
      'třináct',
      'čtrnáct',
      'patnáct',
      'šestnáct',
      'sedmnáct',
      'osmnáct',
      'devatenáct',
      'dvacet',
    ],
  }

  it.each(LANG_IDS)('%s: the numbers to twenty cost 40 sentences, four for each new name', (lang) => {
    const added = owedTo(lang, { contents: sources.contents.filter((content) => content.id !== 'numbers-big') })
    // The name on its own, after "now", and in the two sentences of the hint after a mistake.
    expect(added.filter((line) => line.tone === 'count').map((line) => line.text)).toEqual(TEENS[lang])
    expect(added.filter((line) => line.from.includes('nextIs')).length).toBe(10)
    expect(added.filter((line) => line.from.includes('wrongHint')).length).toBe(20)
    expect(added.length).toBe(40)
  })

  it.each(LANG_IDS)('%s: every figure costs one sentence, its name', (lang) => {
    expect(sources.figures.length).toBeGreaterThan(0)
    for (const figure of sources.figures) {
      const added = owedTo(lang, { figures: sources.figures.filter((other) => other !== figure) })
      expect(added.map((line) => line.from), figure.id).toEqual([[`figure.${figure.id}`]])
    }
  })
})

// Here and not with the other content sets because of what is at stake: its names are the recordings above.
describe('the numbers to twenty', () => {
  const big = registry.contents.get('numbers-big')
  const small = registry.contents.get('numbers')

  it('are a long set, in order and countable, of 1 to 20', () => {
    expect(big).toMatchObject({ ordered: true, countable: true, long: true })
    expect(big?.items.map((item) => [item.id, item.value, item.glyph])).toEqual(
      Array.from({ length: 20 }, (_, index) => [index + 1, index + 1, String(index + 1)]),
    )
  })

  it('begin with the very items of `numbers`, so their names can never differ', () => {
    expect(big?.items.length).toBe(20)
    for (const item of big?.items.slice(0, 10) ?? []) expect(small?.items, String(item.id)).toContain(item)
  })

  it('keep every mix-up of `numbers` that lies among them, and know some among the teens', () => {
    const ids = big?.items.map((item) => item.id) ?? []
    const kept = small?.confusables.filter((group) => group.every((id) => ids.includes(id))) ?? []
    expect(kept.length).toBeGreaterThan(0)
    for (const group of kept) expect(big?.confusables).toContainEqual(group)
    expect(big?.confusables).toContainEqual([16, 19])
    expect(big?.confusables).toContainEqual([12, 20])
  })
})
