import { describe, expect, it } from 'vitest'
import { sentenceId, splitSentences } from '../../src/engine/sentences.js'

describe('splitSentences', () => {
  it('cuts a phrase after every full stop, question mark and exclamation mark', () => {
    expect(splitSentences("Це шість. А шукаємо дев'ять.")).toEqual(['Це шість.', "А шукаємо дев'ять."])
    expect(splitSentences('Порахуй. Скільки тут?')).toEqual(['Порахуй.', 'Скільки тут?'])
    expect(splitSentences('Скриню відкрито! Чудово!')).toEqual(['Скриню відкрито!', 'Чудово!'])
  })

  it('keeps a last sentence that has no mark at its end', () => {
    expect(splitSentences('Нагодуй мавпочку! Знайди число сім')).toEqual(['Нагодуй мавпочку!', 'Знайди число сім'])
    expect(splitSentences('сім')).toEqual(['сім'])
  })

  it('does not cut at a dash, a comma or an apostrophe', () => {
    expect(splitSentences('Рахуй назад. Перше число — сім.')).toEqual(['Рахуй назад.', 'Перше число — сім.'])
    expect(splitSentences('Так, сім!')).toEqual(['Так, сім!'])
    expect(splitSentences("Let's count together.")).toEqual(["Let's count together."])
  })

  it('ignores extra spaces and line breaks', () => {
    expect(splitSentences('  Чудово!   Новий \n рівень! ')).toEqual(['Чудово!', 'Новий рівень!'])
  })

  it('returns nothing for a text with no words', () => {
    expect(splitSentences('')).toEqual([])
    expect(splitSentences('   ')).toEqual([])
    expect(splitSentences(' . ! ')).toEqual([])
  })
})

describe('sentenceId', () => {
  // Recordings on disk are named by this id, so the way it is computed must never change.
  // These are the published FNV-1a (32 bit) test vectors.
  it('is the FNV-1a hash of the sentence, as eight hex digits', () => {
    expect(sentenceId('a')).toBe('e40c292c')
    expect(sentenceId('foobar')).toBe('bf9cf968')
  })

  it('pads short hashes to eight digits', () => {
    // This one begins with a zero, which a plain hex number would drop.
    expect(sentenceId('Знайди число три')).toBe('0d032bbf')
    for (const text of ['сім', 'Знайди число сім', 'Great!', 'To je sedm.']) {
      expect(sentenceId(text)).toMatch(/^[0-9a-f]{8}$/)
    }
  })

  it('does not depend on the spacing around or inside the sentence', () => {
    expect(sentenceId('  Знайди   число сім ')).toBe(sentenceId('Знайди число сім'))
  })

  it('tells apart sentences that differ only by a mark or a capital', () => {
    const ids = ['сім', 'сім.', 'Сім', 'сім!', 'Так, сім!'].map(sentenceId)
    expect(new Set(ids).size).toBe(ids.length)
  })
})
