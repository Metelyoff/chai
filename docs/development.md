# Development

How to run, test and publish the app. For how it is built see [architecture.md](architecture.md);
for the lesson kit see [kit-reference.md](kit-reference.md) and
[adding-lessons.md](adding-lessons.md).

## Requirements

- Node.js 24 (the version is pinned in `.nvmrc`) with npm.
- For the browser tests, `npm run icons` and `npm run figure`: the Playwright browsers, installed once
  with

  ```bash
  npx playwright install chromium webkit
  ```

There is nothing else to set up: no backend, no environment file, no account. Making new
recordings needs two more things; see [Recorded voice](#recorded-voice).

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
| `npm run voice` | Makes the recordings of the spoken sentences. Run without arguments for usage; see [Recorded voice](#recorded-voice). |
| `npm run figure` | Checks the figures of `src/kit/figures/` and draws them into `.figures/`; see [Figures](#figures). |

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
  engine/                   services: language, voice, sounds, progress, router, touch, tilt, catalogue, updates
  kit/                      the lesson constructor
    define-lesson.js        defineLesson()
    types.js                the contracts, as JSDoc types
    run-lesson.js           the lesson screen from start to stars
    pairing.js              which mechanic may teach which content set
    voice-lines.js          every sentence the game can say
    flow/                   the session, the rules of one question and of a row with steps back, frames
    mechanics/              choose.js, sequence.js, count.js, shift.js, connect.js, steer.js
    themes/<id>/            theme.js, scene.js, theme.css
    content/                numbers.js, numbers-big.js, directions.js
    figures/                one picture of points per file
    figures.js              collects the figures and checks their rules
    figure-picture.js       a figure as SVG
    lean.js                 the lean of the device, for the depth of a screen
    ui/                     tiles, the two round buttons, the stars screen, the album, a scene's layers
  lessons/                  one config per lesson
  app/                      menu, parent corner, showcase, shared styles
  assets/audio/             the recorded sentences, per language
public/                     the app icons
scripts/                    the generators and their templates; figure-preview.mjs draws figures;
                            voice.mjs and voice/ make the recordings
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
| `#/dev/figures` | Every figure of `src/kit/figures/`: its picture, its lines alone, how the smallest phones cut it into frames, and what is wrong with it. |
| `#/dev/voice` | Every spoken sentence and its recording. |

The showcase routes (`#/dev`, a combination, `#/dev/figures`) exist on the dev server and in [test mode](#test-mode) only;
`#/dev/voice`, the [listening page](#listening), exists on the dev server only. Any other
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
- `window.__chai` holds `{ lessons: [{ id, levels }], problems, played }`.
- The service worker is not registered, so a cached build never hides fresh code.
- Confetti is not drawn.
- The recordings are switched off, so that tests can read what the pretend synthesiser was asked to
  say. `?test=1&clips=1` uses them with a silent stand-in player, which lists what was "played", as
  `<lang>/<id>`, in `window.__chai.played`.
- The showcase routes work, in a production build too.
- The tilt sensor is off and the picture never sways by itself, so a screenshot is the same every
  time.

Two more parameters help with screenshots and trials, with or without test mode:

| Parameter | What it does |
|---|---|
| `tilt=x,y` | Holds the picture at a lean, as if the device were tilted: each number from -1 to 1, `x` to the right and `y` away. `?test=1&tilt=1,0` is how to photograph the depth of a scene. |
| `level=<JSON>` | Lays settings over the level of a showcase combination (not of a lesson): `&level={"figures":["fish"]}`, URL-encoded. A way to try what a level could be before writing it into a lesson, and to pin one in a test. |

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
| `tests/unit/i18n.test.js` | Every phrase exists in three languages with the same placeholders; phrases are cut into pieces correctly. |
| `tests/unit/picker.test.js` | What is asked next, and which wrong answers are shown. |
| `tests/unit/progress.test.js` | Stars, levels, statistics, collections, settings, surviving broken or unavailable storage, and reading what another tab saved. |
| `tests/unit/define-lesson.test.js` | A lesson without a note for every level in three languages is refused; notes never reach a mechanic. |
| `tests/unit/question.test.js` | The rules of one question and the hint ladder. |
| `tests/unit/climb.test.js` | When a mistake costs a step, and when it brings help instead. |
| `tests/unit/voice.test.js` | The voice never hangs, falls back between voices, and prefers recordings. |
| `tests/unit/clip-player.test.js`, `tests/unit/sentences.test.js` | Loading and playing a recording; cutting a phrase into sentences and naming their files. |
| `tests/unit/voice-lines.test.js` | The list of every sentence the game can say. |
| `tests/unit/voice-clips.test.js` | Every sentence of every language has its recording, and no recording is left over. |
| `tests/unit/voice-script.test.js`, `tests/unit/voice-run.test.js` | The decisions of `npm run voice`: what is left to record, and what a narrator run produced. |
| `tests/unit/scope.test.js`, `tests/unit/rng.test.js` | Cancellation and the seeded random generator. |
| `tests/unit/pairing.test.js` | Which mechanic may teach which content set: a long set only goes to a mechanic made for it. |
| `tests/unit/frames.test.js` | How a figure is cut into frames that fit a board, and where the camera stands for each. |
| `tests/unit/figures.test.js` | The rules of a figure, and that every figure in the kit keeps them. |
| `tests/unit/connect.test.js` | The decisions of `connect`: which figures come, which item stands on which star, what the camera shows. |
| `tests/unit/sides.test.js`, `tests/unit/wheel.test.js` | Which side `steer` asks next; the spring of the ship's wheel. |
| `tests/unit/round.test.js`, `tests/unit/dom.test.js` | What the session adds around a question; pressing and letting go of a button. |
| `tests/unit/album.test.js` | The grid of the album and the mark of a figure in it. |
| `tests/unit/registry.test.js` | What a mechanic finds wrong with the levels of a lesson. |
| `tests/unit/tilt.test.js` | When the motion sensor is read, what it makes of a reading, and the screen that leans with it. |
| `tests/unit/sfx-scale.test.js` | The scale of notes that counting climbs. |

**Browser tests** live in `tests/e2e/` and play the production build.

| File | Checks |
|---|---|
| `tests/e2e/lessons.spec.js` | Every level of every lesson file can be played to a three-star win with no error; every button is at least 56 px and none sits at the bottom edge. |
| `tests/e2e/mechanics.spec.js` | What is particular to counting, gears and order: each tap counts one thing aloud, a wrong gear costs one gear and only once, ten gears stay big enough on small screens, the countdown runs the right way, the missing number fills the gap. |
| `tests/e2e/feedback.spec.js` | What happens after a mistake: the hint, the pause, the glow, the statistics, and that many mistakes still end in a win. A press that never ended does not swallow the next tap, and the buttons of the win screen wait until they are on screen. |
| `tests/e2e/menu.spec.js` | The menu, the languages, a device without a voice, the device's back button, a second tab, the parent corner. One test sends a real touch through the Chromium protocol and runs on `pixel7` only. |
| `tests/e2e/voice.spec.js` | Every level of every lesson, played with mistakes in each language, is spoken by recordings alone: the spare voice of the device is never needed (one browser plays these). A real recording is decoded and played to its end in every test browser. |
| `tests/e2e/steer.spec.js` | The ship's wheel: turning and tapping, mistakes, the sides, the parrot. |
| `tests/e2e/connect.spec.js` | Stars joined into a figure: the picture, the album, a star out of turn, quick taps, a turned screen. |
| `tests/e2e/tilt.spec.js` | The lean and the layers with depth, and the tilt switch in the parent corner. |
| `tests/e2e/offline.spec.js` | After one visit the app loads and plays with the network off, and a recording comes out of the cache. |

Every file except the last runs three times: as a Pixel 7 in Chromium, and as an iPhone 13 and an
iPad in WebKit. The offline test runs once, in Chromium, and is the only one that lets the service
worker in. Speech is stubbed everywhere, so the tests are silent and can assert on what was said.

One file on one device:

```bash
npx playwright test tests/e2e/menu.spec.js --project=pixel7
```

A new lesson needs no new test: the contract tests and the play-through test find it by its file.
Add a test only for behaviour that is new.

## Figures

A figure is a picture made of points that are joined in their order. The `connect` mechanic shows
one as a constellation: every point is a star with the next item of the content set on it, and the
finished picture shows whole when the last star is lit. A figure is one file,
`src/kit/figures/<id>.js`, and the game finds it by itself:

```js
import art from '~icons/fluent-emoji-flat/fish'

export default {
  id: 'fish',
  group: 'sea',
  names: { uk: 'Риба!', en: 'A fish!', cs: 'Ryba!' },
  points: [[10, 59], [28, 36], [59, 18.5] /* … */],
  closed: true,
  art,
}
```

| Field | Meaning |
|---|---|
| `id` | The file name. |
| `group` | What kind of thing it is (`forest`, `sea`, `home`, `tale`): a level may ask for figures of one group. |
| `names` | What the voice calls out when the figure is finished: one whole sentence in `uk`, `en` and `cs`. It is recorded as it is, so it is settled before the recording. |
| `points` | Where the points are, in the order they are joined, on a field of 100 × 100 with x to the right and y down. |
| `closed` | The last point is joined to the first. |
| `art` | SVG markup of the finished picture. It fills the whole field, and the points lie on its outline. |

While the stars are joined the child sees the points, the lines between them and at most a faint
shadow of the picture (`glimpse` in [`connect`](kit-reference.md#connect)), so the lines alone have to
read as the thing. Spend the points on what makes it recognisable (ears, a tail, a beak)
and none on a smooth curve.

`npm run figure` draws every figure into `.figures/` (the folder is not in the repository) and
says what is wrong with each; `npm run figure -- fox owl` does it for the named ones. For a figure
it writes `<id>.png` (the picture on a grid, the points and lines over it, the lines alone) and
`<id>-lines.png`, the lines alone. The page `#/dev/figures` shows the same in the browser.

A new figure starts from a picture: `npm run figure -- --trace fox --points 12` finds the outline of
the icon `fox` of the set `fluent-emoji-flat`, proposes twelve points on it and writes
`trace-fox.png`. Copy the points into a file, then move them by hand until the tool has nothing
left to say and the lines look like a fox.

The rules (`checkFigure` in `src/kit/figures.js`) are those of the smallest screens. A star never
gets smaller than a finger needs, so a figure is shown in frames, a few stars at a time
(`src/kit/flow/frames.js`):

- at least four points, all on the field;
- any two points at least 9 units apart, or they would be one star;
- no line crosses or touches another, the closing line included;
- on a phone of 320 × 568, upright and on its side, every frame holds at least three stars;
- `names` is one sentence in each of the three languages.

A figure that breaks a rule is reported in the console as a catalogue problem and fails
`npm run test`.

## Recorded voice

The game plays one MP3 per spoken sentence, `src/assets/audio/<lang>/<id>.mp3`; `lines.json` beside
them records what each one is. What the folder holds is described in
[its note](../src/assets/audio/README.md). `npm run test` fails while a sentence has no recording,
and the deployment runs it, so a new lesson, phrase or content set needs its recordings before it
can be published.

The narrator is the ElevenLabs connector of Claude Code, reached through a headless `claude -p`
run. The project holds no API key, and the game itself never talks to the service. Generating
spends the paid credits of the account.

What is needed: Claude Code with that connector, `ffmpeg` (with `ffprobe`) for `--ingest`, and a
voice for each language in [`scripts/voice/config.json`](../scripts/voice/config.json). The same
file holds the model, the tone tags, pronunciation replacements (`say`) and the hosts takes may be
downloaded from.

1. `npm run voice -- --todo` lists the sentences with no up-to-date recording.
2. `npm run voice -- --batches` writes the tasks into `voice-work/runs/`, estimates the credits and
   prints the `claude -p` command to run for each batch. A batch is run once: its command refuses to
   start when the batch already has a transcript, and sentences of a run that is not fully collected
   are left out of new batches, because a second generation is paid again.
   A run now and then comes up without the connector, more often when several start together: it
   records nothing and costs nothing, `--collect` names it, and only such a batch is run again,
   after its transcript is deleted.
3. `npm run voice -- --collect <folder>` saves the takes the runs produced. Do it within a day: the
   download links expire. It writes nothing off: what could not be saved is listed, and running it
   again fetches only that.
4. `npm run voice -- --ingest` turns the latest takes into the published clips (silence trimmed,
   one loudness, mono MP3), moves the clips of sentences the game no longer says to
   `voice-work/removed/`, and lists what is still missing or has a suspicious length. It never
   writes over a clip somebody put there by hand.

`--save` and `--save-list` keep a take from a file or an `https` address by hand. Raw takes stay in
`voice-work/`, which is not in git.

A sentence is due again when its text, its tone tag, its `say` replacement, the voice or the model
changes.

### Listening

`#/dev/voice`, on the dev server only, lists every sentence per language with its tone, whether it
has a recording and a play button, and can play them all in a row. Mark a line to be redone and
write what is wrong; a button copies the marked lines.

To record the marked sentences once more with the same words, save the copied lines to a file and
run `npm run voice -- --batches --redo <file>`, then the batches, `--collect` and `--ingest` as
above: the newest take replaces the clip. A word the narrator keeps getting wrong first gets a
replacement under `say` in the settings file.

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
