/** Where everything is kept. Another tab of the app writes to the same place. */
export const STORAGE_KEY = 'chai:v1'
/** Three-star runs on a level before the next level opens. */
const RUNS_TO_LEVEL_UP = 2

/** @typedef {{ stars: number, level: number, plays: number, threeStarRuns: number }} LessonProgress */
/** @typedef {{ seen: number, ok: number, mix?: Record<string, number> }} StoredItem */
/** @typedef {{ lessons: Record<string, LessonProgress>, items: Record<string, Record<string, StoredItem>> }} LangData */
/** @typedef {{ sound: boolean, lang: string | null, tilt: boolean }} Settings `tilt`: the picture leans with the device */
/** @typedef {Record<string, Record<string, number>>} Collections set → thing → how many times it was found */
/** @typedef {{ v: 1, settings: Settings, langs: Record<string, LangData>, collections: Collections }} Data */
/** @typedef {Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>} StorageLike */

/**
 * Stars for a finished session. There is no way to lose: one star is the floor.
 * @param {number} mistakes
 */
export function starsFor(mistakes) {
  if (mistakes <= 1) return 3
  if (mistakes <= 4) return 2
  return 1
}

/** @returns {Data} */
function emptyData() {
  return { v: 1, settings: { sound: true, lang: null, tilt: true }, langs: {}, collections: {} }
}

/** @param {unknown} value */
const isRecord = (value) => typeof value === 'object' && value !== null && !Array.isArray(value)

/** @param {StorageLike} storage @returns {Data} */
function load(storage) {
  try {
    const raw = storage.getItem(STORAGE_KEY)
    if (!raw) return emptyData()
    const parsed = JSON.parse(raw)
    if (!isRecord(parsed) || parsed.v !== 1 || !isRecord(parsed.langs)) return emptyData()
    const data = emptyData()
    if (isRecord(parsed.settings)) Object.assign(data.settings, parsed.settings)
    for (const [lang, value] of Object.entries(parsed.langs)) {
      if (!isRecord(value)) continue
      data.langs[lang] = {
        lessons: isRecord(value.lessons) ? value.lessons : {},
        items: isRecord(value.items) ? value.items : {},
      }
    }
    for (const [set, things] of Object.entries(isRecord(parsed.collections) ? parsed.collections : {})) {
      if (!isRecord(things)) continue
      const counts = Object.entries(things).filter(([, count]) => Number.isInteger(count) && count > 0)
      if (counts.length > 0) data.collections[set] = Object.fromEntries(counts)
    }
    return data
  } catch {
    return emptyData()
  }
}

/**
 * Everything the app remembers, kept on the device only.
 * Stars, levels and answer history are separate for every language:
 * knowing "six" in Ukrainian says nothing about "šest". Collections are shared by all of them.
 *
 * @param {StorageLike} storage
 */
export function createProgress(storage) {
  let data = load(storage)
  /** @type {Set<() => void>} */
  const listeners = new Set()

  function save() {
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(data))
    } catch {
      // Private mode or a full disk: keep playing with what is in memory.
    }
  }

  /** @param {string} lang */
  function langData(lang) {
    return (data.langs[lang] ??= { lessons: {}, items: {} })
  }

  /** @param {string} lang @param {string} lessonId @returns {LessonProgress} */
  function lessonEntry(lang, lessonId) {
    return (langData(lang).lessons[lessonId] ??= { stars: 0, level: 0, plays: 0, threeStarRuns: 0 })
  }

  return {
    /** @param {string} lang @param {string} lessonId @returns {LessonProgress} */
    lesson(lang, lessonId) {
      const saved = data.langs[lang]?.lessons[lessonId]
      return Object.assign({ stars: 0, level: 0, plays: 0, threeStarRuns: 0 }, saved)
    },

    /**
     * @param {string} lang
     * @param {string} lessonId
     * @param {{ stars: number, levels: number }} run `levels` is how many levels the lesson has
     */
    recordRun(lang, lessonId, { stars, levels }) {
      const entry = lessonEntry(lang, lessonId)
      entry.plays += 1
      entry.stars = Math.max(entry.stars, stars)
      let levelUp = false
      if (stars === 3 && entry.level < levels - 1) {
        entry.threeStarRuns += 1
        if (entry.threeStarRuns >= RUNS_TO_LEVEL_UP) {
          entry.level += 1
          entry.threeStarRuns = 0
          levelUp = true
        }
      }
      save()
      return { best: entry.stars, levelUp, level: entry.level }
    },

    /** @param {string} lang @param {string} lessonId @param {number} level */
    setLevel(lang, lessonId, level) {
      const entry = lessonEntry(lang, lessonId)
      entry.level = Math.max(0, level)
      entry.threeStarRuns = 0
      save()
    },

    /**
     * Call for the first attempt at a question only.
     * @param {string} lang
     * @param {string} contentId
     * @param {string | number} expected
     * @param {string | number} chosen
     */
    recordAnswer(lang, contentId, expected, chosen) {
      const items = (langData(lang).items[contentId] ??= {})
      const item = (items[String(expected)] ??= { seen: 0, ok: 0 })
      item.seen += 1
      if (String(expected) === String(chosen)) {
        item.ok += 1
      } else {
        const mix = (item.mix ??= {})
        mix[String(chosen)] = (mix[String(chosen)] ?? 0) + 1
      }
      save()
    },

    /** @param {string} lang @param {string} contentId @returns {Record<string, { seen: number, ok: number }>} */
    itemStats(lang, contentId) {
      const items = data.langs[lang]?.items[contentId] ?? {}
      return Object.fromEntries(Object.entries(items).map(([id, { seen, ok }]) => [id, { seen, ok }]))
    },

    /** "Asked for X, tapped Y", most frequent first. @param {string} lang @param {string} contentId */
    confusions(lang, contentId) {
      const items = data.langs[lang]?.items[contentId] ?? {}
      return Object.entries(items)
        .flatMap(([expected, item]) =>
          Object.entries(item.mix ?? {}).map(([chosen, count]) => ({ expected, chosen, count })),
        )
        .sort((a, b) => b.count - a.count)
    },

    /**
     * Something was found and is kept for good: a constellation, later a sticker or a medal.
     * A set is one for all languages: it is a reward, not a record of what he knows.
     * @param {string} set which collection, for example `figures`
     * @param {string} id
     * @returns {boolean} it was found for the first time
     */
    collect(set, id) {
      const things = (data.collections[set] ??= {})
      const isNew = !things[id]
      things[id] = (things[id] ?? 0) + 1
      save()
      return isNew
    },

    /** How many times each thing of a set was found. @param {string} set @returns {Record<string, number>} */
    collection(set) {
      return { ...data.collections[set] }
    },

    /** @returns {Settings} */
    settings() {
      return { ...data.settings }
    },

    /**
     * @template {keyof Settings} K
     * @param {K} key
     * @param {Settings[K]} value
     */
    setSetting(key, value) {
      data.settings[key] = value
      save()
    },

    /** Forget stars, levels and answer history in every language, and every collection. Settings stay. */
    reset() {
      data = { ...emptyData(), settings: data.settings }
      save()
    },

    /**
     * Read the storage again. Another tab (or the installed app next to a browser tab) may have
     * saved since; without this, the next save here would write an old copy over it.
     */
    reload() {
      data = load(storage)
      for (const listener of listeners) listener()
    },

    /** Called after a reload: what is on screen may be out of date. @param {() => void} listener @returns {() => void} stop */
    onChange(listener) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
  }
}

/** @typedef {ReturnType<typeof createProgress>} Progress */
