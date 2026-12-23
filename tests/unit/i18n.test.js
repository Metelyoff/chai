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

  it('puts the changing words into a phrase and keeps its spacing', () => {
    expect(toParts('Знайди число {name}', { name: { text: 'сім' } })).toEqual([{ text: 'Знайди число ' }, { text: 'сім' }])
    const parts = toParts('Це {got}. А шукаємо {want}.', { got: 'шість', want: "дев'ять" })
    expect(parts.map((part) => part.text).join('')).toBe("Це шість. А шукаємо дев'ять.")
  })

  it('gives the variant of a phrase that was asked for', () => {
    const i18n = createI18n({ strings: STRINGS, initial: 'en' })
    expect(i18n.parts('praise')).toEqual([{ text: 'Great!' }])
    expect(i18n.parts('praise', {}, 2)).toEqual([{ text: 'Super!' }])
  })

  it("turns a theme's own phrase into parts in the current language", () => {
    const i18n = createI18n({ strings: STRINGS, initial: 'cs' })
    expect(i18n.phraseParts({ uk: 'Привіт!', en: 'Hello!', cs: 'Ahoj!' })).toEqual([{ text: 'Ahoj!' }])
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
