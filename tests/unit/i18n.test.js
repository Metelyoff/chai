import { describe, expect, it, vi } from 'vitest'
import { LANG_IDS, createI18n, detectLang, fill, toParts } from '../../src/engine/i18n.js'
import { STRINGS } from '../../src/strings.js'

/** @param {string} text */
const placeholders = (text) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort()

describe('strings', () => {
  it('has every phrase in all three languages, with the same placeholders', () => {
    for (const [key, phrase] of Object.entries(STRINGS)) {
      for (const lang of LANG_IDS) {
        const value = /** @type {Record<string, string | string[]>} */ (phrase)[lang]
        const texts = Array.isArray(value) ? value : [value]
        expect(texts.length, `${key}.${lang}`).toBeGreaterThan(0)
        for (const text of texts) {
          expect(typeof text === 'string' && text.trim().length > 0, `${key}.${lang}`).toBe(true)
          const reference = /** @type {Record<string, string | string[]>} */ (phrase).uk
          const base = Array.isArray(reference) ? reference[0] : reference
          expect(placeholders(text), `${key}.${lang}`).toEqual(placeholders(base))
        }
      }
    }
  })
})

describe('i18n', () => {
  it('fills placeholders', () => {
    expect(fill('Це {got}. Шукай {want}.', { got: 'шість', want: "дев'ять" })).toBe("Це шість. Шукай дев'ять.")
  })

  it('cuts a phrase into recordable pieces and keeps its spacing', () => {
    const seven = { key: 'numbers-7', text: 'сім' }
    expect(toParts('find', 'Знайди число {name}', { name: seven })).toEqual([
      { key: 'find-0', text: 'Знайди число ' },
      seven,
    ])
    const parts = toParts('wrongHint', 'Це {got}. Шукай {want}.', { got: 'шість', want: "дев'ять" })
    expect(parts.map((part) => part.text).join('')).toBe("Це шість. Шукай дев'ять.")
    expect(parts.map((part) => part.key)).toEqual(['wrongHint-0', undefined, 'wrongHint-1', undefined, undefined])
  })

  it('gives each variant of a phrase its own recording keys', () => {
    const i18n = createI18n({ strings: STRINGS, initial: 'en' })
    expect(i18n.parts('praise')).toEqual([{ key: 'praise-0', text: 'Great!' }])
    expect(i18n.parts('praise', {}, 2)).toEqual([{ key: 'praise.2-0', text: 'Super!' }])
  })

  it('translates and switches language', () => {
    const i18n = createI18n({ strings: STRINGS, initial: 'uk' })
    const listener = vi.fn()
    i18n.onChange(listener)
    expect(i18n.t('find', { name: 'сім' })).toBe('Знайди число сім')
    i18n.set('cs')
    expect(i18n.lang).toBe('cs')
    expect(i18n.t('find', { name: 'sedm' })).toBe('Najdi číslo sedm')
    expect(listener).toHaveBeenCalledWith('cs')
  })

  it('picks a phrase object by the current language', () => {
    const i18n = createI18n({ strings: STRINGS, initial: 'en' })
    expect(i18n.pick({ uk: 'нуль', en: 'zero', cs: 'nula' })).toBe('zero')
  })

  it('guesses the language from the device, Ukrainian by default', () => {
    expect(detectLang(['cs-CZ', 'en-US'])).toBe('cs')
    expect(detectLang(['de-DE', 'en-US'])).toBe('en')
    expect(detectLang(['uk'])).toBe('uk')
    expect(detectLang(['de-DE'])).toBe('uk')
    expect(detectLang([])).toBe('uk')
  })
})
