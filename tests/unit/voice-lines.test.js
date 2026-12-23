import { describe, expect, it } from 'vitest'
import { LANG_IDS } from '../../src/engine/i18n.js'
import { sentenceId, splitSentences } from '../../src/engine/sentences.js'
import { gameLines, spokenLines } from '../../src/kit/voice-lines.js'
import { SPOKEN, STRINGS } from '../../src/strings.js'
import { TOPICS } from '../../src/topics.js'

/** The same text in the three languages, told apart by a prefix. @param {string} text */
const all = (text) => ({ uk: text, en: text, cs: text })

const contents = [{ id: 'pets', items: [{ names: all('cat') }, { names: all('dog') }] }]

/** @param {Partial<Parameters<typeof spokenLines>[0]>} input */
const lines = (input) => spokenLines({ strings: {}, spoken: {}, contents: [], themes: [], ...input })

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
})
