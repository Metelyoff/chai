import { beforeEach, describe, expect, it } from 'vitest'
import { createProgress, starsFor } from '../../src/engine/progress.js'

function memoryStorage() {
  /** @type {Map<string, string>} */
  const map = new Map()
  return {
    getItem: (/** @type {string} */ k) => map.get(k) ?? null,
    setItem: (/** @type {string} */ k, /** @type {string} */ v) => void map.set(k, v),
    removeItem: (/** @type {string} */ k) => void map.delete(k),
    map,
  }
}

describe('starsFor', () => {
  it('gives 3 stars for at most one mistake, 2 for at most four, otherwise 1', () => {
    expect([0, 1, 2, 4, 5, 30].map(starsFor)).toEqual([3, 3, 2, 2, 1, 1])
  })
})

describe('progress', () => {
  /** @type {ReturnType<typeof memoryStorage>} */
  let storage
  /** @type {ReturnType<typeof createProgress>} */
  let progress

  beforeEach(() => {
    storage = memoryStorage()
    progress = createProgress(storage)
  })

  it('starts empty', () => {
    expect(progress.lesson('uk', 'numbers-lock')).toEqual({ stars: 0, level: 0, plays: 0, threeStarRuns: 0 })
  })

  it('keeps the best star count', () => {
    progress.recordRun('uk', 'numbers-lock', { stars: 2, levels: 2 })
    progress.recordRun('uk', 'numbers-lock', { stars: 1, levels: 2 })
    expect(progress.lesson('uk', 'numbers-lock').stars).toBe(2)
    expect(progress.lesson('uk', 'numbers-lock').plays).toBe(2)
  })

  it('keeps every language apart', () => {
    progress.recordRun('uk', 'numbers-lock', { stars: 3, levels: 2 })
    progress.recordAnswer('uk', 'numbers', 6, 9)
    expect(progress.lesson('cs', 'numbers-lock').stars).toBe(0)
    expect(progress.itemStats('cs', 'numbers')).toEqual({})
    expect(progress.confusions('en', 'numbers')).toEqual([])
  })

  it('raises the level after two three-star runs, and not past the last level', () => {
    const first = progress.recordRun('uk', 'numbers-lock', { stars: 3, levels: 2 })
    expect(first).toMatchObject({ levelUp: false, level: 0 })
    progress.recordRun('uk', 'numbers-lock', { stars: 2, levels: 2 })
    const second = progress.recordRun('uk', 'numbers-lock', { stars: 3, levels: 2 })
    expect(second).toMatchObject({ levelUp: true, level: 1 })
    progress.recordRun('uk', 'numbers-lock', { stars: 3, levels: 2 })
    const last = progress.recordRun('uk', 'numbers-lock', { stars: 3, levels: 2 })
    expect(last).toMatchObject({ levelUp: false, level: 1 })
  })

  it('lets a parent set the level by hand', () => {
    progress.setLevel('uk', 'numbers-lock', 1)
    expect(progress.lesson('uk', 'numbers-lock').level).toBe(1)
    expect(progress.lesson('uk', 'numbers-lock').threeStarRuns).toBe(0)
  })

  it('counts first attempts and remembers what was mixed up with what', () => {
    progress.recordAnswer('uk', 'numbers', 6, 6)
    progress.recordAnswer('uk', 'numbers', 6, 9)
    progress.recordAnswer('uk', 'numbers', 6, 9)
    progress.recordAnswer('uk', 'numbers', 2, 5)
    expect(progress.itemStats('uk', 'numbers')).toEqual({
      6: { seen: 3, ok: 1 },
      2: { seen: 1, ok: 0 },
    })
    expect(progress.confusions('uk', 'numbers')).toEqual([
      { expected: '6', chosen: '9', count: 2 },
      { expected: '2', chosen: '5', count: 1 },
    ])
  })

  it('survives a reload', () => {
    progress.recordRun('en', 'numbers-lock', { stars: 3, levels: 2 })
    progress.setSetting('sound', false)
    const again = createProgress(storage)
    expect(again.lesson('en', 'numbers-lock').stars).toBe(3)
    expect(again.settings().sound).toBe(false)
  })

  it('resets progress but keeps the settings', () => {
    progress.recordRun('uk', 'numbers-lock', { stars: 3, levels: 2 })
    progress.recordAnswer('uk', 'numbers', 6, 9)
    progress.setSetting('lang', 'cs')
    progress.reset()
    expect(progress.lesson('uk', 'numbers-lock').stars).toBe(0)
    expect(progress.confusions('uk', 'numbers')).toEqual([])
    expect(progress.settings().lang).toBe('cs')
  })

  it('sees what another tab saved after a reload, and no longer writes over it', () => {
    const otherTab = createProgress(storage)
    otherTab.setLevel('uk', 'numbers-lock', 1)
    progress.reload()
    expect(progress.lesson('uk', 'numbers-lock').level).toBe(1)
    progress.recordAnswer('uk', 'numbers', 6, 6)
    expect(createProgress(storage).lesson('uk', 'numbers-lock').level).toBe(1)
  })

  it('tells its listeners about a reload until they stop listening', () => {
    let calls = 0
    const stop = progress.onChange(() => calls++)
    progress.reload()
    expect(calls).toBe(1)
    stop()
    progress.reload()
    expect(calls).toBe(1)
  })

  it('starts fresh when the saved data is broken', () => {
    storage.setItem('chai:v1', '{not json')
    expect(createProgress(storage).lesson('uk', 'x').stars).toBe(0)
    storage.setItem('chai:v1', JSON.stringify({ v: 1, langs: 'oops' }))
    expect(createProgress(storage).lesson('uk', 'x').stars).toBe(0)
  })

  it('keeps working when the storage throws', () => {
    const broken = {
      getItem() {
        throw new Error('denied')
      },
      setItem() {
        throw new Error('denied')
      },
      removeItem() {},
    }
    const p = createProgress(broken)
    p.recordRun('uk', 'numbers-lock', { stars: 3, levels: 2 })
    expect(p.lesson('uk', 'numbers-lock').stars).toBe(3)
  })
})

describe('collection', () => {
  /** @type {ReturnType<typeof memoryStorage>} */
  let storage
  /** @type {ReturnType<typeof createProgress>} */
  let progress

  beforeEach(() => {
    storage = memoryStorage()
    progress = createProgress(storage)
  })

  it('starts empty', () => {
    expect(progress.collection('figures')).toEqual({})
  })

  it('says a thing is new the first time only, and counts every time it is found', () => {
    expect(progress.collect('figures', 'fox')).toBe(true)
    expect(progress.collect('figures', 'fox')).toBe(false)
    expect(progress.collect('figures', 'owl')).toBe(true)
    expect(progress.collection('figures')).toEqual({ fox: 2, owl: 1 })
  })

  it('keeps one set apart from another', () => {
    progress.collect('figures', 'fox')
    expect(progress.collection('stickers')).toEqual({})
  })

  it('is one for all languages and is still there after a restart', () => {
    progress.collect('figures', 'fox')
    progress.recordRun('cs', 'numbers-lock', { stars: 3, levels: 2 })
    expect(createProgress(storage).collection('figures')).toEqual({ fox: 1 })
  })

  it('hands out a copy, so nobody changes what is saved by accident', () => {
    progress.collect('figures', 'fox')
    progress.collection('figures').fox = 99
    expect(progress.collection('figures')).toEqual({ fox: 1 })
  })

  it('is erased by a reset', () => {
    progress.collect('figures', 'fox')
    progress.reset()
    expect(progress.collection('figures')).toEqual({})
    expect(createProgress(storage).collection('figures')).toEqual({})
  })

  it('drops what is not a count when the saved data is damaged', () => {
    storage.setItem(
      'chai:v1',
      JSON.stringify({ v: 1, langs: {}, collections: { figures: { fox: 2, owl: 'many', cat: -1 }, junk: 'oops' } }),
    )
    const loaded = createProgress(storage)
    expect(loaded.collection('figures')).toEqual({ fox: 2 })
    expect(loaded.collection('junk')).toEqual({})
  })
})

describe('settings', () => {
  it('has the tilt switched on until somebody switches it off, and remembers that', () => {
    const storage = memoryStorage()
    const progress = createProgress(storage)
    expect(progress.settings().tilt).toBe(true)
    progress.setSetting('tilt', false)
    expect(createProgress(storage).settings().tilt).toBe(false)
  })

  it('gives data saved before the tilt existed the default', () => {
    const storage = memoryStorage()
    storage.setItem('chai:v1', JSON.stringify({ v: 1, settings: { sound: false, lang: 'cs' }, langs: {} }))
    expect(createProgress(storage).settings()).toEqual({ sound: false, lang: 'cs', tilt: true })
  })
})
