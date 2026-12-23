/**
 * Every phrase of the app in three languages.
 *
 * Spoken phrases must work with any number name in the nominative, so no phrase may need a number
 * to agree with a noun ("Знайди число сім" is fine, "сім бананів" is not).
 * Apostrophes are plain ' because speech engines read it more reliably than ʼ.
 *
 * @satisfies {Record<string, import('./engine/i18n.js').PhraseOrList>}
 */
export const STRINGS = {
  // ── spoken in lessons ───────────────────────────────────────────────
  find: { uk: 'Знайди число {name}', en: 'Find number {name}', cs: 'Najdi číslo {name}' },
  wrongHint: {
    uk: 'Це {got}. Шукай {want}.',
    en: 'This is {got}. Look for {want}.',
    cs: 'To je {got}. Hledej číslo {want}.',
  },
  countUp: {
    uk: 'Рахуй по порядку. Перше число — {name}.',
    en: 'Count in order. The first number is {name}.',
    cs: 'Počítej popořadě. První číslo je {name}.',
  },
  countDown: {
    uk: 'Рахуй назад. Перше число — {name}.',
    en: 'Count backwards. The first number is {name}.',
    cs: 'Počítej pozpátku. První číslo je {name}.',
  },
  nextIs: { uk: 'Тепер {name}.', en: 'Now {name}.', cs: 'Teď {name}.' },
  missing: { uk: 'Яке число загубилось?', en: 'Which number is missing?', cs: 'Které číslo se ztratilo?' },
  howMany: { uk: 'Порахуй. Скільки тут?', en: 'Count them. How many are there?', cs: 'Spočítej. Kolik jich tu je?' },
  countAgain: {
    uk: 'Це {got}. Порахуй ще раз.',
    en: 'This is {got}. Count again.',
    cs: 'To je {got}. Spočítej to znovu.',
  },
  countTogether: { uk: 'Порахуймо разом.', en: "Let's count together.", cs: 'Spočítáme to spolu.' },
  praise: {
    uk: ['Чудово!', 'Молодець!', 'Супер!', 'Так тримати!'],
    en: ['Great!', 'Well done!', 'Super!', 'Keep it up!'],
    cs: ['Skvěle!', 'Výborně!', 'Super!', 'Jen tak dál!'],
  },
  win: { uk: 'Чудова робота!', en: 'Great job!', cs: 'Skvělá práce!' },
  levelUp: { uk: 'Новий рівень!', en: 'New level!', cs: 'Nová úroveň!' },

  // ── names of controls (for screen readers) ──────────────────────────
  home: { uk: 'Додому', en: 'Home', cs: 'Domů' },
  repeat: { uk: 'Повторити завдання', en: 'Repeat the task', cs: 'Zopakovat úkol' },
  again: { uk: 'Ще раз', en: 'Play again', cs: 'Ještě jednou' },
  listen: { uk: 'Послухати', en: 'Listen', cs: 'Poslechnout' },
  stars: { uk: 'Зірок: {n} із 3', en: 'Stars: {n} of 3', cs: 'Hvězdy: {n} ze 3' },

  // ── topics ──────────────────────────────────────────────────────────
  topicNumbers: { uk: 'Цифри', en: 'Numbers', cs: 'Čísla' },

  // ── parent corner (read by adults) ──────────────────────────────────
  parents: { uk: 'Для батьків', en: 'For parents', cs: 'Pro rodiče' },
  holdHint: { uk: 'Утримуйте дві секунди', en: 'Hold for two seconds', cs: 'Držte dvě sekundy' },
  close: { uk: 'Закрити', en: 'Close', cs: 'Zavřít' },
  sound: { uk: 'Звук і голос', en: 'Sound and voice', cs: 'Zvuk a hlas' },
  on: { uk: 'увімкнено', en: 'on', cs: 'zapnuto' },
  off: { uk: 'вимкнено', en: 'off', cs: 'vypnuto' },
  voices: { uk: 'Голоси на цьому пристрої', en: 'Voices on this device', cs: 'Hlasy v tomto zařízení' },
  voiceOk: { uk: 'є', en: 'available', cs: 'je k dispozici' },
  voiceNone: {
    uk: 'немає — число показується на екрані',
    en: 'missing — the number is shown on screen',
    cs: 'chybí — číslo se ukáže na obrazovce',
  },
  voiceUnknown: { uk: 'перевіриться під час гри', en: 'checked while playing', cs: 'ověří se při hře' },
  levels: { uk: 'Рівень уроків', en: 'Lesson level', cs: 'Úroveň lekcí' },
  levelN: { uk: 'Рівень {n}', en: 'Level {n}', cs: 'Úroveň {n}' },
  progressLang: {
    uk: 'Прогрес окремий для кожної мови. Зараз: {lang}.',
    en: 'Progress is kept per language. Now: {lang}.',
    cs: 'Postup se ukládá pro každý jazyk zvlášť. Nyní: {lang}.',
  },
  mixups: { uk: 'Що плутається', en: 'Mix-ups', cs: 'Co se plete' },
  mixupsEmpty: { uk: 'Поки немає помилок.', en: 'No mistakes yet.', cs: 'Zatím žádné chyby.' },
  asked: { uk: 'Просили', en: 'Asked for', cs: 'Zadáno' },
  tapped: { uk: 'Натиснуто', en: 'Tapped', cs: 'Zvoleno' },
  times: { uk: 'Разів', en: 'Times', cs: 'Počet' },
  reset: { uk: 'Скинути прогрес', en: 'Reset progress', cs: 'Vymazat postup' },
  resetConfirm: {
    uk: 'Натисніть ще раз, щоб стерти зірки й статистику',
    en: 'Tap again to erase stars and statistics',
    cs: 'Klepněte znovu pro vymazání hvězd a statistik',
  },
  resetDone: { uk: 'Прогрес стерто', en: 'Progress erased', cs: 'Postup vymazán' },
  build: { uk: 'Збірка від {date}', en: 'Build of {date}', cs: 'Sestavení z {date}' },
  oops: { uk: 'Ой! Щось зламалось.', en: 'Oops! Something broke.', cs: 'Jejda! Něco se pokazilo.' },
}
