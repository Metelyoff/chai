/**
 * Every phrase of the app in three languages.
 *
 * Spoken phrases must work with any number name in the nominative, so no phrase may need a number
 * to agree with a noun ("Знайди число сім" is fine, "сім бананів" is not).
 * A spoken phrase is recorded sentence by sentence, so one sentence holds at most one changing word:
 * "Це {got}. А шукаємо {want}." is fine, "Це {got}, а шукаємо {want}." is not.
 * Apostrophes are plain ' because speech engines read it more reliably than ʼ.
 *
 * @satisfies {Record<string, import('./engine/i18n.js').PhraseOrList>}
 */
export const STRINGS = {
  // ── spoken in lessons ───────────────────────────────────────────────
  find: { uk: 'Знайди число {name}', en: 'Find number {name}', cs: 'Najdi číslo {name}' },
  found: { uk: 'Так, {name}!', en: 'Yes, {name}!', cs: 'Ano, {name}!' },
  wrongHint: {
    uk: 'Це {got}. А шукаємо {want}.',
    en: "This is {got}. Let's find {want}.",
    cs: 'To je {got}. Hledáme číslo {want}.',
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
  // The task of a row that is joined (stars of a figure). The first item is said after it with `nextIs`.
  joinInOrder: { uk: "З'єднуй по порядку.", en: 'Join them in order.', cs: 'Spojuj popořadě.' },
  // A mistake that costs one step. What is due now is said after it with `nextIs`.
  stepBack: { uk: 'Це {got}. Крок назад.', en: 'This is {got}. One step back.', cs: 'To je {got}. Krok zpět.' },
  missing: { uk: 'Яке число загубилось?', en: 'Which number is missing?', cs: 'Které číslo se ztratilo?' },
  howMany: { uk: 'Порахуй. Скільки тут?', en: 'Count them. How many are there?', cs: 'Spočítej. Kolik jich tu je?' },
  countAgain: {
    uk: 'Це {got}. Порахуй ще раз.',
    en: 'This is {got}. Count again.',
    cs: 'To je {got}. Spočítej to znovu.',
  },
  countTogether: { uk: 'Порахуймо разом.', en: "Let's count together.", cs: 'Spočítáme to spolu.' },
  // Turning a wheel. After a mistake `thatWas`, and then `steer` with the way that is due.
  steer: { uk: 'Кермо {name}!', en: 'Turn {name}!', cs: 'Kormidlo {name}!' },
  thatWas: { uk: 'Це було {got}.', en: 'That was {got}.', cs: 'To bylo {got}.' },
  // Names the side to steer away from.
  danger: { uk: 'Небезпека {name}!', en: 'Danger on the {name}!', cs: 'Nebezpečí {name}!' },
  // Said after the line of a finished stage ("Мавпочка наїлась! Ура!"): a cheer for what happened,
  // so nothing that confirms an answer ("Правильно!").
  praise: {
    uk: ['Чудово!', 'Молодець!', 'Супер!', 'Так тримати!', 'Ура!', 'Клас!', 'Оце так!', 'Вийшло!'],
    en: ['Great!', 'Well done!', 'Super!', 'Keep it up!', 'Hooray!', 'Awesome!', 'Wow!', 'You did it!'],
    cs: ['Skvěle!', 'Výborně!', 'Super!', 'Jen tak dál!', 'Hurá!', 'Paráda!', 'Páni!', 'Povedlo se!'],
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
  topicDirections: { uk: 'Орієнтація', en: 'Directions', cs: 'Orientace' },

  // ── parent corner (read by adults) ──────────────────────────────────
  parents: { uk: 'Для батьків', en: 'For parents', cs: 'Pro rodiče' },
  holdHint: { uk: 'Утримуйте дві секунди', en: 'Hold for two seconds', cs: 'Držte dvě sekundy' },
  close: { uk: 'Закрити', en: 'Close', cs: 'Zavřít' },
  sound: { uk: 'Звук і голос', en: 'Sound and voice', cs: 'Zvuk a hlas' },
  tilt: {
    uk: 'Картинка рухається від нахилу',
    en: 'The picture moves when tilted',
    cs: 'Obrázek se hýbe při naklonění',
  },
  // On a device that gives its motion sensor only after a tap (iOS): the button that asks for it.
  tiltAsk: { uk: 'Дозволити датчик руху', en: 'Allow the motion sensor', cs: 'Povolit snímač pohybu' },
  tiltNone: {
    uk: 'Цей пристрій не повідомляє про нахил: гра та сама, лише без руху картинки.',
    en: 'This device does not report its tilt: the game is the same, only the picture stays still.',
    cs: 'Toto zařízení nehlásí naklonění: hra je stejná, jen se obrázek nehýbe.',
  },
  progressFor: { uk: 'Прогрес для мови', en: 'Progress in', cs: 'Postup pro jazyk' },
  voiceNone: {
    uk: 'На цьому пристрої немає голосу для цієї мови: завдання показується на екрані.',
    en: 'This device has no voice for this language: the task is shown on screen.',
    cs: 'Toto zařízení nemá pro tento jazyk hlas: úkol se ukáže na obrazovce.',
  },
  voiceUnknown: {
    uk: 'Чи є голос для цієї мови, з\'ясується під час гри.',
    en: 'Whether there is a voice for this language will show while playing.',
    cs: 'Jestli je pro tento jazyk hlas, se ukáže při hře.',
  },
  levelN: { uk: 'Рівень {n}', en: 'Level {n}', cs: 'Úroveň {n}' },
  levelAuto: {
    uk: 'Наступний рівень відкривається сам після двох ігор на три зірки.',
    en: 'The next level opens by itself after two three-star games.',
    cs: 'Další úroveň se otevře sama po dvou hrách na tři hvězdy.',
  },
  mixups: { uk: 'Що плутається', en: 'Mix-ups', cs: 'Co se plete' },
  mixupsHint: {
    uk: 'Просили · натиснуто. Рахується лише перша спроба.',
    en: 'Asked for · tapped. Only the first try counts.',
    cs: 'Zadáno · zvoleno. Počítá se jen první pokus.',
  },
  mixupsEmpty: { uk: 'Поки немає помилок.', en: 'No mistakes yet.', cs: 'Zatím žádné chyby.' },
  reset: { uk: 'Скинути прогрес', en: 'Reset progress', cs: 'Vymazat postup' },
  resetAsk: {
    uk: 'Стерти зірки, рівні, статистику й колекцію для всіх мов?',
    en: 'Erase stars, levels, statistics and the collection for all languages?',
    cs: 'Vymazat hvězdy, úrovně, statistiky a sbírku pro všechny jazyky?',
  },
  resetYes: { uk: 'Стерти', en: 'Erase', cs: 'Vymazat' },
  cancel: { uk: 'Скасувати', en: 'Cancel', cs: 'Zrušit' },
  resetDone: { uk: 'Прогрес стерто', en: 'Progress erased', cs: 'Postup vymazán' },
  build: { uk: 'Збірка від {date}', en: 'Build of {date}', cs: 'Sestavení z {date}' },
  oops: { uk: 'Ой! Щось зламалось.', en: 'Oops! Something broke.', cs: 'Jejda! Něco se pokazilo.' },
}

/**
 * How a recorded sentence should sound. The recording script turns a tone into directions for the
 * narrator; the game itself only plays the result.
 *
 * - `task`    a task: unhurried, clear, friendly
 * - `count`   the bare name of an item, as said while counting
 * - `found`   a glad "yes" after a right answer
 * - `hint`    after a mistake: gentle and encouraging, never a reproach
 * - `cheer`   praise and wins: delighted
 * - `invite`  the opening line of a world or a topic: playful
 *
 * @typedef {'task' | 'count' | 'found' | 'hint' | 'cheer' | 'invite'} Tone
 */

/**
 * The phrases of `STRINGS` the game says aloud, each with its tone. A phrase that is spoken but
 * missing here gets no recording, so the device's synthesiser says it in another voice.
 *
 * @satisfies {Partial<Record<keyof typeof STRINGS, Tone>>}
 */
export const SPOKEN = {
  find: 'task',
  countUp: 'task',
  countDown: 'task',
  nextIs: 'task',
  joinInOrder: 'task',
  missing: 'task',
  howMany: 'task',
  steer: 'task',
  danger: 'task',
  found: 'found',
  wrongHint: 'hint',
  countAgain: 'hint',
  countTogether: 'hint',
  stepBack: 'hint',
  thatWas: 'hint',
  praise: 'cheer',
  win: 'cheer',
  levelUp: 'cheer',
  topicNumbers: 'invite',
  topicDirections: 'invite',
}
