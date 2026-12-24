# Chai

Game lessons for a five-year-old who cannot read yet. Every task is spoken and shown in pictures,
and everything is done with one finger. It is a web app for a phone or a tablet, and after the
first visit it works without the internet.

**Play it:** <https://metelyoff.github.io/chai/>

| Menu | Treasure lock | Rocket launch | Bananas for the monkey | Elf sled race | Constellations |
|---|---|---|---|---|---|
| ![The menu with its lessons](docs/images/menu.png) | ![A treasure chest with a digit lock](docs/images/treasure-lock.png) | ![A rocket and number tiles to tap in order](docs/images/rocket-launch.png) | ![Bananas to count and three number tiles](docs/images/bananas.png) | ![Elves racing on sleds and a gear lever with numbers](docs/images/elf-race.png) | ![Numbered stars joined by rays in a night sky, an animal showing faintly behind them](docs/images/constellations.png) |

## What is inside

Two sections: Numbers, with five lessons (three with two levels, one with three, one with four), and
Directions, with one lesson of three levels.

| Lesson | What the child does | What it trains |
|---|---|---|
| Treasure lock | Hears a number and finds its digit on the lock of a pirate chest. | Recognising the digits 0–9 by name. |
| Rocket launch | Taps the numbers in order to fuel a rocket, then counts down to launch it. | The order of the numbers 1–10, forwards and backwards. |
| Bananas for the monkey | Counts bananas into a basket, one tap each, and taps how many there are. | The link between a quantity and its numeral. |
| Elf sled race | Shifts the gears of a racing sled by tapping the numbers in order; a wrong gear costs one gear. | The order of the numbers 1–10: up from one, on from any number, and down. |
| Constellations | Joins numbered stars in order until an animal shows in the night sky; the animals found are kept in an album. | The order of the numbers 1–10, then up to 20. |
| Course to the island | Hears "left" or "right" and turns a pirate ship's wheel that way, with a finger or a tap. | Telling left from right by their names. |

- **No reading.** A recorded voice says every task, repeats it after a pause, and helps after a mistake.
- **Three languages:** Ukrainian, English and Czech, for the voice and the screen. Progress is kept
  separately for each.
- **No losing.** No timer and no lives. Every session ends with one to three stars; two three-star
  sessions open the next level.
- **Made for small hands.** Big buttons, one finger, upright or sideways.
- **Works offline,** voice included. Installable to the home screen as a PWA.
- **Private.** No accounts, no analytics, no network requests while playing. Progress stays in the
  browser of the device.
- **A corner for parents** behind a two-second hold: sound, the level of every lesson with a line on
  what it changes, the progress in each language, what gets mixed up, a switch for the
  picture that moves when the device is tilted, and a reset.

How to use it with a child is in the [guide for parents](docs/parents-guide.md).

## Quick start

Needs Node.js 24.

```bash
npm install
npm run dev
```

Open the address Vite prints. `#/dev` lists every combination of mechanic, theme and content that
can be played, published or not.

The checks the deployment runs:

```bash
npx playwright install chromium webkit
npm run typecheck && npm run test && npm run build && npm run e2e
```

The first line is needed once. More in [docs/development.md](docs/development.md).

## How it is built

A lesson is three independent parts: a **mechanic** (what the child does), a **theme** (what it
looks and sounds like) and a **content set** (what is taught). None of them knows the other two, so
a new theme works with every mechanic and a new lesson is a short config:

```js
export default defineLesson({
  id: 'numbers-bananas',
  topic: 'numbers',
  order: 3,
  title: { uk: 'Банани для мавпочки', en: 'Bananas for the monkey', cs: 'Banány pro opičku' },
  mechanic: 'count',
  theme: 'jungle',
  content: 'numbers',
  levels: [
    {
      note: { uk: "До п'яти бананів", en: 'Up to five bananas', cs: 'Nejvýš pět banánů' },
      min: 1,
      max: 5,
      distractors: 'any',
    },
    {
      note: {
        uk: 'До десяти бананів; серед відповідей — сусідні й схожі числа',
        en: 'Up to ten bananas; the wrong answers are neighbours and look-alikes',
        cs: 'Nejvýš deset banánů; mezi odpověďmi jsou sousední a podobná čísla',
      },
      min: 1,
      max: 10,
      distractors: 'near',
    },
  ],
})
```

Plain JavaScript with JSDoc types, built by Vite. No framework and no backend.

## Documentation

| Page | For whom | What is in it |
|---|---|---|
| [docs/parents-guide.md](docs/parents-guide.md) | parents | Putting it on a device, languages and voices, what each lesson trains, stars and levels, the parent corner, privacy, what to check when something is wrong. |
| [docs/development.md](docs/development.md) | developers | Commands, layout, routes, test mode, tests, offline support, publishing. |
| [docs/architecture.md](docs/architecture.md) | developers | How the app is put together and why. |
| [docs/kit-reference.md](docs/kit-reference.md) | developers | The exact contracts of the lesson kit: lesson, mechanic, theme, content, session, services, saved data. |
| [docs/adding-lessons.md](docs/adding-lessons.md) | developers | A worked example of a new lesson and of a new theme. |

The project is developed with Claude Code. Its rules are in [CLAUDE.md](CLAUDE.md), and the design
rules for a five-year-old, the how-to for new lessons and the way to turn a drawing on paper into
game art are the skills in `.claude/skills/`.

## Third-party materials

What ships with the app:

| Material | Used for | Licence |
|---|---|---|
| [GSAP](https://gsap.com) | animation | [GSAP standard "no charge" licence](https://gsap.com/standard-license) |
| [ZzFX](https://github.com/KilledByAPixel/ZzFX) by Frank Force | sound effects | MIT |
| [canvas-confetti](https://github.com/catdad/canvas-confetti) by Kiril Vatev | confetti | ISC |
| [Nunito](https://fontsource.org/fonts/nunito), packaged by Fontsource | the font | SIL Open Font License 1.1 |
| [Fluent Emoji](https://github.com/microsoft/fluentui-emoji) by Microsoft, flat set | pictures | MIT |
| [circle-flags](https://github.com/HatScripts/circle-flags) by HatScripts | the three flags | MIT |
| [Workbox](https://github.com/GoogleChrome/workbox) | offline cache | MIT |
| Speech generated with [ElevenLabs](https://elevenlabs.io), voices Nila, Gigi and Kristýna | the recordings in `src/assets/audio/` | made on a paid plan, under the terms of that service |

Built and tested with Vite, vite-plugin-pwa, unplugin-icons, TypeScript (as a type checker only),
Vitest and Playwright. Exact versions are in `package.json`.
