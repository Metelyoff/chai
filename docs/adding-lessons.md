# Adding lessons and themes

Two worked examples: a new lesson made of parts that already exist, and a new theme. Read
[architecture.md](architecture.md) first if "mechanic × theme × content" is new to you;
[kit-reference.md](kit-reference.md) has every setting and contract used below.

This page shows the path once. The complete step lists, including a new content set and a new
mechanic, are in the project's
[`new-lesson` skill](../.claude/skills/new-lesson/SKILL.md), and the rules a lesson for a
five-year-old has to keep are in the
[`kids-lesson-design` skill](../.claude/skills/kids-lesson-design/SKILL.md). Both are plain
Markdown. Read the second one before designing anything: most of what makes a lesson work for a
child who cannot read is written there, not in the code.

## Which of the four are you adding?

| You want | You add | Work |
|---|---|---|
| a new game from what exists | a lesson | one short file |
| a new world: dinosaurs, a farm | a theme | a folder of three files; it then works with every mechanic |
| something new to learn: letters, colours | a content set | one file, and maybe a menu section |
| a new thing for the child to do | a mechanic | one file; only when no existing mechanic can express the activity |

Most ideas are just a lesson.

A new animal for [Constellations](parents-guide.md#constellations) is none of these: it is a figure,
one file in `src/kit/figures/` with a name, the points in their order and a picture.
`npm run figure` checks it, and a level that asks for its size or group picks it up by itself. How to
make one is in [Figures](development.md#figures). Its name is one new sentence to record in each
language.

## Example 1: a lesson from existing parts

The showcase already has counting in space: stars to count into a crate. Publishing it as a lesson
takes one file.

**1. Try the combination.** Start `npm run dev`, open `#/dev` and play the row `count` / `space` /
`numbers`.

**2. Generate the file.** The id starts with the topic:

```bash
npm run new:lesson -- numbers-stars --mechanic count --theme space --content numbers
```

This creates the file `numbers-stars.js` in `src/lessons/`, placed last in its menu section. The generator
refuses an id that exists and names the mechanics, themes and content sets there are when one is
misspelt.

**3. Write the title and the levels.** The settings a level may change are listed at the top of
the mechanic's file and in [kit-reference.md](kit-reference.md#count). Every level also has a
`note`: one short sentence in three languages that tells a parent what the level is. It is shown
in the parent corner under the level buttons, and `npm run test` fails without it.

```js
import { defineLesson } from '../kit/define-lesson.js'

/**
 * Count the stars into the crate and tap how many there are; the rocket takes them along.
 * Trains the link between a quantity and its numeral, 1-10.
 */
export default defineLesson({
  id: 'numbers-stars',
  topic: 'numbers',
  order: 6,
  title: { uk: 'Зірки для ракети', en: 'Stars for the rocket', cs: 'Hvězdy pro raketu' },
  mechanic: 'count',
  theme: 'space',
  content: 'numbers',
  levels: [
    // Up to five: a pile small enough to count without losing track.
    {
      note: { uk: "До п'яти зірок", en: 'Up to five stars', cs: 'Nejvýš pět hvězd' },
      min: 1,
      max: 5,
    },
    // Up to ten, and the wrong answers are the neighbours and the look-alikes.
    {
      note: {
        uk: 'До десяти зірок; серед відповідей — сусідні й схожі числа',
        en: 'Up to ten stars; the wrong answers are neighbours and look-alikes',
        cs: 'Nejvýš deset hvězd; mezi odpověďmi jsou sousední a podobná čísla',
      },
      min: 1,
      max: 10,
      distractors: 'near',
    },
  ],
})
```

Level 1 lets the child succeed at once; each next level adds exactly one new thing.

**4. Play it.** The lesson is on the menu as a new porthole, and at `#/lesson/numbers-stars`. Play
every level on a phone-sized screen, upright and sideways; once with deliberate mistakes to hear
the hints; once with sound switched off in the parent corner. `#/lesson/numbers-stars/1` opens the
second level directly.

**5. Describe it.** Add the lesson to the table in [`README.md`](../README.md) and to
[parents-guide.md](parents-guide.md). `npm run test` fails until both name the lesson by its
English title.

**6. Run the checks.**

```bash
npm run typecheck && npm run test && npm run build && npm run e2e
```

No test has to be written: the contract tests and the play-through test pick the new file up by
themselves.

To take a lesson away again, delete its file and its description. Stars saved for it stay on the
device, unused.

## Example 2: a new theme

**1. Generate it.**

```bash
npm run new:theme -- farm
```

This creates the folder `farm/` in `src/kit/themes/` with three files. The result is plain but complete: open
`#/dev` and the theme is there, playable with every mechanic.

| File | Holds |
|---|---|
| `theme.js` | the id, the phrases, what to count, and the timelines |
| `scene.js` | the scene and the picture for the menu card |
| `theme.css` | the look of the scene and of the answer tiles |

**2. Decide the world in one sentence**: who lives there, what the goal of a stage is, and what
"one step closer" looks like. In the six themes there are, a stage is a chest to unlock, a
rocket to fuel, a meal for a monkey, a sled race to win, a constellation to light and a leg of a
voyage.

**3. Write the phrases** in `theme.js`, in all three languages. No phrase may need a number to
agree with a noun.

```js
phrases: {
  intro: { uk: 'Нагодуй курчат!', en: 'Feed the chicks!', cs: 'Nakrm kuřátka!' },
  groupDone: { uk: 'Курча наїлось!', en: 'The chick is full!', cs: 'Kuřátko se najedlo!' },
  win: { uk: 'Усі курчата ситі!', en: 'All the chicks are fed!', cs: 'Všechna kuřátka jsou sytá!' },
},
```

**4. Draw the scene** in `scene.js` and `theme.css`. Pictures come from Fluent Emoji, imported as
SVG strings, and from your own flat SVG in the same style; characters are original, never copied
from a cartoon or a game. A drawing on paper becomes such an SVG with the
[`drawing-to-svg` skill](../.claude/skills/drawing-to-svg/SKILL.md): its script traces a photo on
your own machine (it needs [`uv`](https://docs.astral.sh/uv/)), and the photo stays in the ignored
`.drawings/` folder.

```js
import chickIcon from '~icons/fluent-emoji-flat/hatching-chick'
```

Sizes inside the scene use container units (`cqw`, `cqh`, `cqmin`): the scene is a wide strip on an
upright phone and a tall panel on a tablet lying on its side, and has to look right in both. Keep
the top corners free; the home and speaker buttons sit there.

Build the picture from layers, far to near, with `layer` from
[`src/kit/ui/layer.js`](../src/kit/ui/layer.js): they shift as the device is tilted, and a flat scene
stands out among the others. Three are enough: the sky, something in the middle, and the ground with
all that stands on it. The row that counts progress stays outside the layers. The rules are in
[Depth](kit-reference.md#depth); `tests/e2e/tilt.spec.js` has a list of scenes to add yours to.

**5. Skin the tiles** in `theme.css`. Check the contrast of the digit against the tile.

```css
.theme-farm {
  --tile-bg: #fff3c4;
  --tile-fg: #5b3a1e;
  --tile-lip: #d9b65c;
  --board-bg: #6aa84f;
}
```

**6. Animate the moments.** A theme animates `correct`, `wrong`, `progress` and `win`, and usually
`enter`. `progress` is where the world moves: a step moves it a little, and `groupDone` is the big
moment of the stage. A stage may have 2 steps, 20 or more, so whatever shows the steps must fit them
all.
The optional `regress` undoes the last step, for a mechanic where a mistake costs one (`shift`); the
generated theme already has it.

```js
progress(refs, { step, groupDone }, ctx) {
  const mark = refs.steps.children[step - 1]
  const timeline = gsap.timeline()
  if (mark) {
    timeline
      .call(() => {
        mark.dataset.lit = ''
        ctx.sfx.play('pop')
      })
      .fromTo(mark, { scale: 1.6 }, { scale: 1, duration: 0.3, ease: 'back.out(3)' })
  }
  if (!groupDone) return timeline
  return timeline.call(() => ctx.sfx.fanfare()).to(refs.hero, { y: '-30%', duration: 0.3, yoyo: true, repeat: 1 })
},
```

Timelines move only `transform` and `opacity`, and stay short: the child is waiting to go on.

**7. Choose what is counted.** `countable` in `theme.js` names the thing the `count` mechanic puts
on the board and where counted things go: coins and a money bag, stars and a crate, bananas and a
basket.

**8. Play the theme with every mechanic** in `#/dev`, not only the one you had in mind.

**9. Describe it and run the checks.** Add the theme to the table of themes in
[kit-reference.md](kit-reference.md#the-themes), then run `npm run typecheck && npm run test`. The
documentation test fails until the page names the theme's id.

A theme alone changes nothing on the menu; it gets there through a lesson, as in example 1.

### Depth and a whole-screen world

Both are optional; `night` does both.

**Depth.** Give a layer of the scene the class `depth` and a `--depth`: small for far things, large
for near ones, negative for a reflection. The layer then shifts as the device is tilted. Make it a
little wider than the scene, or its edge shows. GSAP must animate a child of such an element, never
the element itself. An element that wants the lean for a look of its own (a glint that slides) takes
the class `leans` and uses `--lean-x` and `--lean-y` in its CSS; [Depth](kit-reference.md#depth) has
the details.

**A whole screen.** `backdrop: true` in `theme.js` says that the scene also works as the whole
screen, with the board of an `overlay` mechanic (`connect`, `steer`) laid over it. Keep its sky calm, and set
`--ground`, the height at the bottom that belongs to the ground (from `16vh` to `24vh`), in
`theme.css`. With the other mechanics the scene keeps its usual part of the screen, so check both.

## Two traps with GSAP

Both cost an afternoon the first time.

**GSAP switches off the CSS properties `translate`, `rotate` and `scale` on what it animates.** It
writes `translate: none; rotate: none; scale: none` inline on every element it touches. An element
that is placed or flipped with one of those properties in CSS loses that the first time GSAP
animates it. Give such an element a wrapper and let GSAP move the wrapper, or put the CSS on a
child.

```css
/* The tile itself is animated by GSAP, so the smaller size goes on its face. */
.tile[data-done] .tile__face {
  scale: 0.8;
}
```

**`from` and `fromTo` placed later in a timeline jump to their start state at once.** GSAP renders
their starting values the moment the timeline is built, not when their turn comes. A mark that is
meant to pop in at the end of a stage shows up enlarged from the start. Give them
`immediateRender: false`.

```js
timeline.fromTo(
  flower,
  { scale: 1.7, rotation: -30 },
  { scale: 1, rotation: 0, duration: 0.4, ease: 'back.out(3)', immediateRender: false },
)
```

## A new content set or a new mechanic

Both are described step by step in the
[`new-lesson` skill](../.claude/skills/new-lesson/SKILL.md). In short:

- A **content set** is a copy of [`src/kit/content/numbers.js`](../src/kit/content/numbers.js) with
  its own items. `ordered` and `countable` decide which mechanics will accept it. Read every spoken
  phrase in [`src/strings.js`](../src/strings.js) with a few of the new names in place of `{name}`,
  in all three languages; a phrase that sounds wrong needs rewording for everybody. A new menu
  section is one more entry in [`src/topics.js`](../src/topics.js).
- A set with more items than fit a board is marked `long`, as
  [`numbers-big`](../src/kit/content/numbers-big.js) is. Only a mechanic that is `long` too takes it
  (today `connect`), and only the sentences that mechanic says are recorded with its names.
- A **mechanic** builds its tiles and calls the session: `session.start`, then for every stage
  `session.beginGroup` and one `session.ask` per step. Speaking, hints, the pause after a mistake,
  statistics and the theme's animations all happen inside `ask`; a mechanic does not redo them.

## Recordings for what is new

The game speaks with recordings, one per sentence and language, and `npm run test` fails while a
sentence it can say has none. A lesson made of existing parts usually adds no sentence. A theme
adds its three phrases, a figure adds its name, a content set adds about seven sentences for each new
item (a `long` one only those its mechanics say: four with `connect`), and a reworded phrase adds
itself, each in three languages. How they are made, and what it takes, is in
[Recorded voice](development.md#recorded-voice).

## Before calling it done

The checks are green, the lesson was played by hand both ways up, with mistakes and without sound,
every new sentence is recorded and was listened to, and the list "Before calling a lesson done" in the
[`kids-lesson-design` skill](../.claude/skills/kids-lesson-design/SKILL.md) holds.
