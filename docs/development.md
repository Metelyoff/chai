# Development

How to run, test and publish the app. For how it is built see [architecture.md](architecture.md);
for the lesson kit see [kit-reference.md](kit-reference.md) and
[adding-lessons.md](adding-lessons.md).

## Requirements

- Node.js 24 (the version is pinned in `.nvmrc`) with npm.
- For the browser tests and for `npm run icons`: the Playwright browsers, installed once with

  ```bash
  npx playwright install chromium webkit
  ```

There is nothing else to set up: no backend, no environment file, no account.

## Quick start

```bash
npm install
npm run dev
```

Vite prints the address, normally `http://localhost:5173/`. The app is made for touch; in a desktop
browser switch on the device toolbar of the developer tools and pick a phone or a tablet.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Dev server with hot reload. `#/dev` lists every mechanic × theme × content combination. |
| `npm run typecheck` | Checks the JSDoc types of `src/` and `tests/unit/` with `tsc --noEmit`. |
| `npm run test` | Vitest: engine logic, the contracts of the kit, and this documentation. |
| `npm run build` | Production build into `dist/`. |
| `npm run preview` | Serves `dist/` at `http://localhost:4173/`. |
| `npm run e2e` | Playwright plays the built app on a Pixel 7, an iPhone 13 and an iPad. Run `npm run build` first. |
| `npm run icons` | Renders `public/icon.svg` into the PNG icons. Only after changing the icon; the PNGs are committed. |
| `npm run new:lesson` | Creates a lesson file. Run without arguments for usage. |
| `npm run new:theme` | Creates a theme folder. Run without arguments for usage. |

Before a push, run what the deployment runs:

```bash
npm run typecheck && npm run test && npm run build && npm run e2e
```

`npm run e2e` starts `npm run preview` by itself, or uses a preview server that is already running
on port 4173. Either way it tests what is in `dist/`, so a forgotten build tests old code.

## Layout

```
index.html                  the page: one empty element and the script
src/
  main.js                   loads the styles and starts the app
  strings.js                every phrase, in uk, en and cs
  topics.js                 the menu sections
  engine/                   services: language, voice, sounds, progress, router, touch, catalogue, updates
  kit/                      the lesson constructor
    define-lesson.js        defineLesson()
    types.js                the contracts, as JSDoc types
    run-lesson.js           the lesson screen from start to stars
    flow/                   the session and the rules of one question
    mechanics/              choose.js, sequence.js, count.js
    themes/<id>/            theme.js, scene.js, theme.css
    content/                numbers.js
    ui/                     tiles, the two round buttons, the stars screen
  lessons/                  one config per lesson
  app/                      menu, parent corner, showcase, shared styles
  assets/audio/             optional recordings of the phrases
public/                     the app icons
scripts/                    the generators and their templates
tests/unit/                 Vitest
tests/e2e/                  Playwright
.github/workflows/          the deployment
.claude/skills/             the project's design rules and how-to, written for Claude Code
```

## Routes

The app has one page; the screen is chosen by the part of the address after `#`.

| Address | Screen |
|---|---|
| `#/` | The menu. |
| `#/lesson/<id>` | A lesson at the level saved for the current language. |
| `#/lesson/<id>/<level>` | The same lesson at a given level, counted from 0. A level that does not exist is brought into range. |
| `#/dev` | The showcase: every combination that can work together, with a link per level. |
| `#/dev/<mechanic>/<theme>/<content>/<level>` | One combination from the showcase. |

The two `#/dev` routes exist on the dev server and in [test mode](#test-mode) only. Any other
address, or an unknown lesson id, leads to the menu.

A showcase combination that is not published as a lesson borrows its levels from a lesson with the
same mechanic and content, and plays with the mechanic's defaults when there is none. It saves no
stars and no level; first answers still go into the statistics of the content set.

## Test mode

Adding `?test=1` to the address, before the `#`, switches test mode on:

```
http://localhost:5173/?test=1#/lesson/numbers-lock/0
```

- Animations and pauses run 20 times faster. `?test=1&speed=1` keeps real time, which is what to
  use for looking at an animation; any other number sets another factor.
- The id of the right answer is published in `data-expected` on the lesson screen. A child never
  sees it.
- `window.__chai` holds `{ lessons: [{ id, levels }], problems }`.
- The service worker is not registered, so a cached build never hides fresh code.
- Confetti is not drawn.
- The showcase routes work, in a production build too.

The lesson screen is the element `.stage`. Tests read its state from these attributes:

| Attribute | Value |
|---|---|
| `data-lesson` | The lesson id. Absent for a showcase combination. |
| `data-level` | The level in play, from 0. |
| `data-state` | `playing`, then `won`. |
| `data-stars` | 1 to 3, set together with `won`. |
| `data-q` | The number of the question in the session, from 1. It changes when a new question is asked. |
| `data-expected` | Test mode only: the id of the right answer. |
| `data-group`, `data-groups` | The stage in play, from 0, and how many stages the session has. |

Other handles the tests use: an answer tile is `.tile[data-value="<id>"]`; a menu card is
`.card[data-lesson="<id>"]` and carries `data-stars` and `data-level`; a flag is
`.lang[data-lang="<lang>"]` and carries `data-voice`; the parents' button is `.gear`. In the parent
corner the buttons carry `data-action` (`close`, `sound`, `reset`, `reset-confirm`,
`reset-cancel`), a language is `.ptab[data-view="<lang>"]`, a lesson is
`.plesson[data-lesson="<id>"]` with `data-level`, and its level buttons are `.pseg`. The attributes
that exist for styling are listed in
[kit-reference.md](kit-reference.md#state-attributes-and-css-hooks).

[`tests/e2e/helpers.js`](../tests/e2e/helpers.js) has what a browser test needs: `stubSpeech`
replaces the speech engine with a silent one that writes down what it was asked to say, `setVoices`
lets that pretend device finish loading its voices, `useLang` starts from a clean device with a
chosen language, `answerRight` taps the expected tile and waits for the lesson to move on,
`playToWin` plays to the end.

## Tests

**Types.** The code is plain JavaScript with JSDoc types, checked strictly. There is no compile
step: the browser runs what is written.

**Unit tests** live in `tests/unit/` and run in Node, without a browser.

| File | Checks |
|---|---|
| `tests/unit/contract.test.js` | Every lesson, mechanic, theme and content set in the catalogue keeps its contract. A new part is covered the moment its file exists. |
| `tests/unit/docs.test.js` | The documentation names only files, links and commands that exist, and describes every lesson, mechanic and theme. |
| `tests/unit/i18n.test.js` | Every phrase exists in three languages with the same placeholders; phrases are cut into recordable pieces correctly. |
| `tests/unit/picker.test.js` | What is asked next, and which wrong answers are shown. |
| `tests/unit/progress.test.js` | Stars, levels, statistics, surviving broken or unavailable storage, and reading what another tab saved. |
| `tests/unit/define-lesson.test.js` | A lesson without a note for every level in three languages is refused; notes never reach a mechanic. |
| `tests/unit/question.test.js` | The rules of one question and the hint ladder. |
| `tests/unit/voice.test.js` | The voice never hangs, falls back between voices, and prefers recordings. |
| `tests/unit/scope.test.js`, `tests/unit/rng.test.js` | Cancellation and the seeded random generator. |

**Browser tests** live in `tests/e2e/` and play the production build.

| File | Checks |
|---|---|
| `tests/e2e/lessons.spec.js` | Every level of every lesson file can be played to a three-star win with no error; every button is at least 56 px and none sits at the bottom edge. |
| `tests/e2e/mechanics.spec.js` | What is particular to counting and to order: each tap counts one thing aloud, the countdown runs the right way, the missing number fills the gap. |
| `tests/e2e/feedback.spec.js` | What happens after a mistake: the hint, the pause, the glow, the statistics, and that many mistakes still end in a win. A press that never ended does not swallow the next tap, and the buttons of the win screen wait until they are on screen. |
| `tests/e2e/menu.spec.js` | The menu, the languages, a device without a voice, the device's back button, a second tab, the parent corner. One test sends a real touch through the Chromium protocol and runs on `pixel7` only. |
| `tests/e2e/offline.spec.js` | After one visit the app loads and plays with the network off. |

Every file except the last runs three times: as a Pixel 7 in Chromium, and as an iPhone 13 and an
iPad in WebKit. The offline test runs once, in Chromium, and is the only one that lets the service
worker in. Speech is stubbed everywhere, so the tests are silent and can assert on what was said.

One file on one device:

```bash
npx playwright test tests/e2e/menu.spec.js --project=pixel7
```

A new lesson needs no new test: the contract tests and the play-through test find it by its file.
Add a test only for behaviour that is new.

## Offline and updates

The build is a PWA made by `vite-plugin-pwa` (see `vite.config.js`). The service worker caches
every script, style, picture, font and recording of the build, so after the first visit the app
works without a network.

A new version is applied only while the menu is on screen, never in the middle of a lesson; see
[`src/engine/pwa.js`](../src/engine/pwa.js). The service worker is registered in a production build
only, and not in test mode.

To try it by hand: `npm run build`, `npm run preview`, open `http://localhost:4173/`, wait a moment,
then switch the network off in the developer tools and reload.

The date of the build is shown at the bottom of the parent corner. It tells which version a device
is running.

## Publishing

The site is served by GitHub Pages at <https://metelyoff.github.io/chai/>.
[`.github/workflows/deploy.yml`](../.github/workflows/deploy.yml) runs on every push to `main`, and
by hand from the Actions tab:

1. `npm ci`
2. `npm run typecheck`
3. `npm run test`
4. `npm run build`, with `BASE_PATH=/chai/`
5. the browser tests against that build
6. the upload of `dist/` and the deployment

If a step fails, nothing is published and the site keeps its last version. When the browser tests
fail, their traces are kept for 7 days as the artifact `playwright-results` of the run.

`BASE_PATH` is the path the site is served from. It is read by `vite.config.js` and
`playwright.config.js`; locally it defaults to `/`. To repeat the deployment's build on your machine:

```bash
BASE_PATH=/chai/ npm run build && BASE_PATH=/chai/ npm run e2e
```

Stop a preview server that is still running first: it serves the site from `/`.

A copy of the repository under another name needs its own name in `BASE_PATH` in the workflow,
and GitHub Pages set to deploy from GitHub Actions in the repository settings.

## Rules of the project

The hard rules (what a lesson is, that the child cannot read, what may be animated, privacy) are in
[`CLAUDE.md`](../CLAUDE.md). The design rules for a five-year-old are in the
[`kids-lesson-design` skill](../.claude/skills/kids-lesson-design/SKILL.md). Both are written for
Claude Code, which is used to develop this project, and both read well for a person.
