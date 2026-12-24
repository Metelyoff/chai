# Lesson kit reference

The exact contracts of the lesson kit: what a lesson, a mechanic, a theme and a content set must
provide, and what the kit gives them in return. For the ideas behind it read
[architecture.md](architecture.md); for a worked example read [adding-lessons.md](adding-lessons.md).

The types on this page are the JSDoc types in [`src/kit/types.js`](../src/kit/types.js).
`npm run typecheck` checks every file against them.

- [The catalogue](#the-catalogue)
- [Lesson](#lesson)
- [Mechanics](#mechanics)
- [Session](#session)
- [Theme](#theme)
- [Content](#content)
- [Services](#services)
- [Scope](#scope)
- [Helpers](#helpers)
- [State attributes and CSS hooks](#state-attributes-and-css-hooks)
- [Phrases](#phrases)
- [Saved data](#saved-data)

## The catalogue

A file placed in one of four folders registers itself; there is no list to edit.
[`src/engine/registry.js`](../src/engine/registry.js) collects them when the app starts.

| Part | File | Its id is |
|---|---|---|
| lesson | `src/lessons/<id>.js` | the file name |
| mechanic | `src/kit/mechanics/<id>.js` | the file name |
| theme | `src/kit/themes/<id>/theme.js` | the folder name |
| content | `src/kit/content/<id>.js` | the file name |

Each file has a default export with an `id` that equals the name above. Whatever is wrong with the
catalogue is collected in `problems` (exported by the registry): a missing default export, an id
that differs from the file name, a lesson that names an unknown topic, theme, content or mechanic,
a mechanic that cannot teach the lesson's content (`canTeach`, see [Content](#content)), a level
that the mechanic's `check` finds wrong, and a figure that breaks a rule. The app logs the list to
the console, the showcase prints it, and the contract tests fail on it.

Figures, the pictures of points that `connect` joins, register themselves the same way from
`src/kit/figures/<id>.js`; [`src/kit/figures.js`](../src/kit/figures.js) collects them. Their fields
and rules are in [development.md](development.md#figures). `figures` is the map of all of them by id,
`figuresOf({ group, min, max })` lists those that fit, smallest first (`min` and `max` count points),
and `checkFigure(figure)` says what is wrong with one.

Menu sections are listed by hand in [`src/topics.js`](../src/topics.js): `{ id, title, icon }`,
where `title` is a key of `STRINGS` and `icon` is SVG markup. A section with no lessons is not shown.

## Lesson

A lesson is a config passed to `defineLesson` from
[`src/kit/define-lesson.js`](../src/kit/define-lesson.js).

```js
import { defineLesson } from '../kit/define-lesson.js'

// A phone keypad: 1–9, then 0.
const KEYPAD = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0]

export default defineLesson({
  id: 'numbers-lock',
  topic: 'numbers',
  order: 1,
  title: { uk: 'Замок від скарбу', en: 'Treasure lock', cs: 'Zámek od pokladu' },
  mechanic: 'choose',
  theme: 'pirate',
  content: 'numbers',
  levels: [
    {
      note: {
        uk: 'Клавіші на звичних місцях, як на телефоні',
        en: 'Keys in their usual places, as on a phone',
        cs: 'Klávesy na obvyklých místech, jako na telefonu',
      },
      pool: KEYPAD,
      shuffle: false,
      weights: { 0: 0.35 },
    },
    {
      note: {
        uk: 'Ті самі цифри, але перемішані',
        en: 'The same digits, shuffled',
        cs: 'Stejné číslice, ale zamíchané',
      },
      pool: KEYPAD,
      shuffle: true,
    },
  ],
})
```

This is [`src/lessons/numbers-lock.js`](../src/lessons/numbers-lock.js) without its comments.

| Field | Type | Meaning |
|---|---|---|
| `id` | string | Lowercase words joined by hyphens; the same as the file name. |
| `topic` | string | Menu section, an id from `src/topics.js`. |
| `order` | number, optional | Place inside the section, smaller first. Default 100; ties are sorted by id. |
| `title` | `{ uk, en, cs }` | Read to screen readers on the menu card and shown in the parent corner. |
| `mechanic` | string | Id of a mechanic. |
| `theme` | string | Id of a theme. |
| `content` | string | Id of a content set. |
| `levels` | object[] | From easiest to hardest, at least one. Each has a `note` for parents in `{ uk, en, cs }`; the rest is laid over the mechanic's `defaults`. |
| `mount` | `(game) => Promise<void>`, optional | Replaces the mechanic for a one-off lesson. No lesson uses it yet. |

`defineLesson` throws at start-up, naming the lesson, when `id`, `topic`, `mechanic`, `theme` or
`content` is missing, when the id is not lowercase words joined by hyphens, when a title is missing
in one of the three languages, when `levels` is empty, or when a level has no `note` in one of the
three languages. It returns the config frozen, with the notes moved out of the levels into
`levelNotes`.

### Levels

The level that is played is `{ ...mechanic.defaults, ...lesson.levels[index] }`: a shallow merge, so
a level lists only what it changes. The menu opens the level saved for the current language. The
saved level goes up by one after two three-star sessions on it, and never past the last level; a
parent can set it by hand in the parent corner.

`note` is the one reserved key of a level: a short sentence that tells a parent what the level is,
such as "The same digits, shuffled". The parent corner shows it under the level buttons, because a
level that only shuffles the keys looks the same as the one before it. `defineLesson` moves the
notes to `lesson.levelNotes`, in the order of the levels, so `lesson.levels[index]` holds settings
only and a mechanic never sees a note. On the menu a card shows the level as dots under its stars,
one for each level, when the lesson has more than one.

### The published lessons

| Id | English title | Mechanic | Theme |
|---|---|---|---|
| `numbers-lock` | Treasure lock | `choose` | `pirate` |
| `numbers-rocket` | Rocket launch | `sequence` | `space` |
| `numbers-bananas` | Bananas for the monkey | `count` | `jungle` |
| `numbers-sled` | Elf sled race | `shift` | `winter` |
| `numbers-sky` | Constellations | `connect` | `night` |
| `directions-ship` | Course to the island | `steer` | `voyage` |

The first four teach the content set `numbers`, `numbers-sky` teaches `numbers-big`,
`directions-ship` teaches `directions`. Their levels:

| Lesson | Level | What is asked |
|---|---|---|
| `numbers-lock` | 1 | keypad 1–9 then 0, keys in place, 0 asked less often |
| | 2 | the same keys, shuffled |
| `numbers-rocket` | 1 | order 1→5, 6→10, then 5→1 |
| | 2 | order 1→10, 10→1, then the missing number three times |
| `numbers-bananas` | 1 | quantities 1–5, any wrong answers |
| | 2 | quantities 1–10, wrong answers are neighbours and look-alikes |
| `numbers-sled` | 1 | gears 1→3, 1→4, 1→5 |
| | 2 | gears 1→6, 1→10 |
| | 3 | gears 3→7, 5→9, 6→10 |
| | 4 | shifting down: 5→1, 8→4, 10→6 |
| `numbers-sky` | 1 | two figures of up to 10 points |
| | 2 | one figure of 11–15 points; from 11 the voice says each number first |
| | 3 | one figure of 16–20 points, the same from 11 |
| `directions-ship` | 1 | left or right by ear; the first two turns of each stage are shown |
| | 2 | left or right by voice only |
| | 3 | the voice names the side of the danger, and the child steers the other way |

## Mechanics

A mechanic decides what is asked and which tiles are on the board. Everything else about a
question belongs to the [session](#session).

| Field | Type | Meaning |
|---|---|---|
| `id` | string | Also the CSS class `mech-<id>` on the stage. |
| `defaults` | object | Level settings a lesson may override. |
| `supports(content)` | `=> boolean` | Can this mechanic teach this content set? |
| `run(game)` | `=> Promise<void>` | Plays one session to its end. |
| `long` | boolean, optional | It can teach a `long` content set: it shows a part of it at a time. |
| `layout` | `'overlay'`, optional | Its board has no shape of its own and may lie over a scene that fills the screen. This happens only with a theme that is a `backdrop`. |
| `speaks` | string[], optional | The phrases with a changing word that it says, those `ask` says by itself included. Only these are recorded with the names of a set it can teach. Without it every such phrase is. |
| `check(level, content)` | `=> string[]`, optional | What is wrong with a level for this content, with the defaults already under it; empty when it can be played. The catalogue asks it for every level of every lesson. |

Which mechanic may teach which set is decided by `canTeach(mechanic, content)` in
[`src/kit/pairing.js`](../src/kit/pairing.js): the mechanic must support the set, and a `long` set
goes only to a `long` mechanic.

`run` receives a `Game`:

| Field | Meaning |
|---|---|
| `board` | The element where the mechanic puts its tiles. |
| `content` | The content set. |
| `theme` | The theme. `count` takes `theme.countable` from it; a mechanic needs nothing else of a theme. |
| `level` | The defaults with the lesson's level on top. |
| `session` | See [Session](#session). |
| `ctx` | See [Services](#services). |
| `scope` | See [Scope](#scope). |

### `choose`

"Hear it, find it": the voice names an item and the child taps it among all the tiles.
Supports any content set with at least three items: with two they would strictly alternate, and the
child could win without listening.
Source: [`src/kit/mechanics/choose.js`](../src/kit/mechanics/choose.js).

| Setting | Default | Meaning |
|---|---|---|
| `pool` | `null` | Ids on the board, in board order. `null` means every item of the content. |
| `shuffle` | `false` | Put the tiles in a random order, so the place no longer gives the answer away. |
| `groups` | `3` | Stages in a session. |
| `steps` | `3` | Answers per stage. |
| `weights` | `{}` | How often an id is asked compared to the others, for example `{ 0: 0.35 }`. Default weight is 1. |

One grid stays on the board for the whole session. What is asked next is chosen by the picker (see
[`src/engine/picker.js`](../src/engine/picker.js)): never the same item twice in a row, and an item
answered wrong before, in this session or in earlier ones in this language, comes up more often.
The spoken task is the phrase `find`.

### `sequence`

"What comes next": the child taps the items in their order, up or down, and at a harder level
finds the one that is missing from the row. Supports content sets with `ordered: true`.
Source: [`src/kit/mechanics/sequence.js`](../src/kit/mechanics/sequence.js).

| Setting | Default | Meaning |
|---|---|---|
| `rounds` | `[{ type: 'order', from: 1, to: 5 }]` | The stages of a session, one entry per stage. |

A round is one of:

| Round | What the child does |
|---|---|
| `{ type: 'order', from, to }` | Taps every item from `from` to `to` in order. `to` before `from` counts down. The stage has as many steps as the row has items. |
| `{ type: 'missing', from, to, count }` | Sees the row `from`…`to` with one item replaced by `?` and picks the missing one among three tiles, `count` times (default 3). |

`from` and `to` are item ids. In an `order` round the tiles are shuffled; the task (`countUp` or
`countDown`, naming the first item) is said once for the whole row, and a silent pause brings
`nextIs` with the item that is due. Every right tap plays the next note of a scale, so counting up
climbs and counting down descends. An answered tile stays in its place but leaves the game
(`data-done`). In a `missing` round the two wrong tiles are the look-alikes and neighbours of the
answer, the three tiles are in their natural order, and the same item is never hidden twice in a row.

### `count`

"How many": a pile of things and a few number tiles. Tapping a thing says the next number and moves
the thing into the collector, the way children are taught to count: touch, say, move aside. The
last number said is the answer. Supports content sets with `countable: true`.
Source: [`src/kit/mechanics/count.js`](../src/kit/mechanics/count.js).

| Setting | Default | Meaning |
|---|---|---|
| `min` | `1` | The smallest quantity asked. |
| `max` | `5` | The largest quantity asked. Above 5 the pile is laid out in two rows. |
| `choices` | `3` | How many number tiles are shown. |
| `distractors` | `'any'` | `'any'` for random wrong numbers, `'near'` for the neighbours and the look-alikes. |
| `groups` | `3` | Stages in a session. |
| `steps` | `2` | Questions per stage. |

The things and the collector are the theme's `countable.icon` and `countable.collector`. The number
tiles are in their natural order. After the first mistake the voice says `countAgain` and the pile
comes back; after every later one it says `countTogether` and the game counts the pile aloud
itself, one thing at a time. The number tiles stay tappable during that count.

### `shift`

"Shift the gears": the items are the slots of a gear lever's gate, and the child puts the lever into
them in their order, up or down. Every item keeps its place on the gate, so only the order is asked.
Supports content sets with `ordered: true`.
Source: [`src/kit/mechanics/shift.js`](../src/kit/mechanics/shift.js).

| Setting | Default | Meaning |
|---|---|---|
| `rounds` | `[{ from: 1, to: 5 }]` | The stages of a session, one `{ from, to }` of item ids per stage: every gear from `from` to `to`. `to` before `from` shifts down. |
| `slip` | `true` | A mistake drops the lever one gear back. `false`: a mistake never costs a gear. |

The gate holds the items from the lower end of the round to the higher, in pairs on both sides of a
rail. The task (`countUp` or `countDown`, naming the first item) is said once for the whole stage;
after that the repeat, by the speaker button or after a silence, is `nextIs` with the item that is
due. A right tap is named by its bare name, plays the item's own note of the scale (so shifting up
climbs and shifting down descends) and the `shift` sound, and moves the lever into the slot. A done
slot stays in its place but leaves the game (`data-done`). The asks are made with `ahead` and
`upcoming`, so a child who knows the row may tap faster than the lever moves: his taps wait their
turn and none is lost, and a gear tapped out of turn meanwhile is not shown as taken.

With `slip`, a mistake costs one step: the lever drops one gear back (to neutral from the first
gear), that slot comes back into play, the hint is `stepBack` followed by `nextIs` for it, and the
theme's `regress` timeline runs. It happens at most once for the same gear. The gear that was lost
and the gear that was missed are then asked with help: the right slot glows at the first mistake, no
further step is lost and the answer is not written into the statistics. The first gear of a stage
has nothing to lose, so a mistake there gets the usual hint. The rules of the step back have no
screen in them and are in [`src/kit/flow/climb.js`](../src/kit/flow/climb.js): `createClimb(length)`.

### `connect`

"Join the stars": the points of a figure are stars with the items on them, and the child taps them in
their order. A ray joins each star to the one before, and the finished figure turns into its picture,
is named aloud and is kept (`progress.collect('figures', id)`). Every star keeps its place, so only
the order is asked. Supports content sets with `ordered: true`, long ones included. It is `long`, its
`layout` is `'overlay'`, and it `speaks` `nextIs` and `wrongHint`.
Source: [`src/kit/mechanics/connect.js`](../src/kit/mechanics/connect.js).

| Setting | Default | Meaning |
|---|---|---|
| `figures` | `{ max: 10 }` | Which figures may come: a list of ids, or `{ group, min, max }` where `min` and `max` count points. A figure with more points than the content has items from `from` on is left out. |
| `pick` | `2` | How many figures a session has; each is a stage. Figures not found yet come first, then those found least often. |
| `from` | `1` | The id of the item on the first star. |
| `nameFrom` | `null` | From this item id on the voice says which item is next before every tap. `null`: only a silence brings a nudge. |
| `glimpse` | `0.2` | How much of the picture shows under the stars by the time the last one is due, from 0 to 1. Nothing shows for the first third of the stars. 0 keeps the picture for the end. |
| `album` | `true` | The figures of the album shown when the session begins (if one of them was found before) and when it ends: `true` for every figure, what `figures` takes for some of them, or `false` for no album. |

The task (`joinInOrder`, then `nextIs` for the first item) is said once for the whole figure; after
that a silence brings only `nextIs`. A right tap is named by its bare name, plays the note of the
star's place in the figure, and the asks are made with `ahead` and `upcoming`. A star is
`clamp(56px, 20vmin - 8px, 92px)` across: 56 px on a 320 px phone, 64 from 360, 92 on a tablet; a lit
star leaves the tab order. `check` refuses a level for which no
figure fits, or fewer than `pick`.

The stars keep their size on screen, so a figure is shown in [frames](#frames): the camera flies to
the next one when a frame is lit, and out to the whole figure at the end. For people who asked for
less motion it cuts instead of flying.

### `steer`

"Take the helm": the voice says a way, and the child turns a ship's wheel that way, with a finger or
by tapping the button on that side of it (see [Helpers](#helpers), `createWheel`). Supports content
sets of exactly two items, one with `turn: -1` and one with `turn: 1`. Its `layout` is `'overlay'`,
and it `speaks` `steer`, `thatWas` and `danger`.
Source: [`src/kit/mechanics/steer.js`](../src/kit/mechanics/steer.js).

| Setting | Default | Meaning |
|---|---|---|
| `groups` | `3` | Stages in a session. |
| `steps` | `4` | Turns per stage. |
| `guide` | `0` | How many turns at the start of every stage are helped: the right button glows from the beginning, and the answer stays out of the statistics. |
| `away` | `false` | The voice names where the danger is (`danger`) and the child steers the other way. That is a step of thinking more than knowing the word, so it stays out of the statistics too. |

Every question first calls `session.approach` (something comes up straight ahead, or with `away` at
the side of the danger), then asks with `announce: 'name'` and `echo: true` without waiting for it,
so the child may turn at once. The task is `steer` with the way that is due. After a mistake the
hint is `thatWas` with what was turned to, then `steer`; with `away` it is `steer` alone, because the
word was known and the other step was missed. With no voice an arrow shows the way to steer; with
`away` it is a warning sign and the arrow of the danger (`⚠️ ←`), so the thinking is left to the child.
From the second mistake on the usual glow comes, and
the wheel also gets stiff the wrong way.

The order of the sides does not come from the picker, which never repeats an item and so would
alternate two of them. It comes from `createSides({ rng, count })` in
[`src/kit/flow/sides.js`](../src/kit/flow/sides.js): both sides come equally often, one side at most
three times in a row, and a side that was missed returns within the next two questions when it has
any left.

### Tile grids

`createTiles` sets `data-count` on the grid and
[`src/app/styles/stage.css`](../src/app/styles/stage.css) picks the shape from it and from the
shape of the board:

| Tiles | Tall or square board | Wide board |
|---|---|---|
| 2 | 2 × 1 | 2 × 1 |
| 3 | 3 × 1 | 3 × 1 |
| 4 | 2 × 2 | 4 × 1 |
| 5 | 3 × 2 | 5 × 1 |
| 6 | 3 × 2 | 3 × 2 |
| 7–8 | 3 × 3 | 4 × 2 |
| 9 | 3 × 3 | 5 × 2 |
| 10 | 3 × 4, the tenth tile centred like a phone keypad | 5 × 2 |
| 11–12 | 3 × 4 | 6 × 2 |

Columns × rows. A board is "wide" when it is more than 1.15 times as wide as it is tall. A mechanic
that needs another number of tiles adds its shape there.

## Session

The part every lesson shares: say the task, wait for a tap, react, climb the hint ladder, keep the
statistics, move the scene. Source: [`src/kit/flow/round.js`](../src/kit/flow/round.js).

| Member | Meaning |
|---|---|
| `start({ groups })` | Call once: how many stages the session has. |
| `beginGroup({ steps })` | A new stage begins. Plays the theme's `enter` timeline and resolves when it ends. |
| `ask(ask)` | Asks one question; resolves with `{ mistakes, solved }` once it was answered right, or with `oneTry` once it was answered at all. |
| `approach({ side })` | Something comes up before a question, `side` being `'ahead'`, `'left'` or `'right'`: plays the theme's `approach` timeline and resolves when it is there. A mechanic need not wait. |
| `stepBack()` | The stage loses the step made last: plays the theme's `regress` timeline and resolves when the scene is still again. |
| `say(parts)` | Says something and waits for it, or for the screen to close. |
| `open` | `true` while an answer given now is taken: not between questions, nor in the pause after a mistake. |
| `busy()` | The child is doing something useful (counting): start the silence timer over. |
| `itemPart(id)` | The name of an item as a piece of a spoken phrase. |
| `mistakes` | Wrong answers in the whole session so far. |

A mechanic calls `start`, then for every stage `beginGroup` and one `ask` per step. A mechanic where a
mistake costs a step calls `stepBack` and asks for the lost step again.

### What `ask` takes

| Field | Type | Meaning |
|---|---|---|
| `expected` | item id | The right answer. |
| `tiles` | `Map<id, HTMLElement>` | The answers on the board that can be tapped now. |
| `prompt` | parts | What to say. |
| `reprompt` | parts, optional | What to say on a repeat. Default: the prompt. |
| `visual` | string, optional | Shown next to the speaker when the device cannot speak. |
| `silent` | boolean, optional | Do not say the prompt now; it was said for the whole stage. |
| `announce` | boolean, `'found'` or `'name'`, optional | What to say when the answer is found. `'found'` (the default, same as `true`): the glad sentence of the phrase `found`. `'name'`: the bare name, as `sequence` does in an `order` round. `false`: nothing. |
| `echo` | boolean, optional | After the name, the theme's character says it once more in a funny voice (see the theme's `echo`). Without one nothing happens. |
| `hint(got, mistakes)` | `=> parts`, optional | What to say after a mistake. Default: the phrase `wrongHint`. |
| `onCorrect()` | optional | Replaces the usual "right" sound, and runs before the scene moves. |
| `onMistake(mistakes)` | optional | Extra help from the mechanic; awaited before taps are accepted again. |
| `oneTry` | boolean, optional | A wrong tap also ends the question, after the usual reaction. It resolves with `solved: false`, the step is not counted, and the mechanic decides what comes next. |
| `onReady(again)` | optional | An answer that was begun too early may be given now: the task was said (`again` is `false`), or the pause after a mistake is over (`true`). For a control that can be held, like the wheel. |
| `glowAfter` | number, optional | Mistakes before the right answer glows. Default 2; 0 makes it glow from the start. |
| `record` | boolean, optional | Default `true`. `false` keeps the answer out of the statistics: a repeat with help says nothing about what the child knows. |
| `ahead` | boolean, optional | For a row whose next answer follows from the last. Taps that come while the scene is still answering are kept (`data-ahead` on the tile) and answer the next questions in turn. Only a tap that turns out right is taken; the first one that does not empties the queue without a word and without a record. |
| `upcoming` | item ids, optional | With `ahead`: the answers of the questions after this one, in order. A tap ahead is then shown as taken only when it is the next of them; any other ends the tapping ahead at once and never looks taken. `shift` and `connect` give it. |

"Parts" is what `ctx.i18n.parts(key, vars)` returns.

### What `ask` does

1. Says the theme's `intro` phrase in front of the first task of the session, then the prompt.
2. The speaker button repeats the task. After 8 seconds of silence, measured from the end of the
   phrase, the task repeats itself; after 3 unanswered repeats it stays quiet.
3. On a wrong tap: the `wrong` sound, the hint, the theme's `wrong` timeline, and taps are ignored
   for 0.8 seconds, so tapping everything does not solve the task. From the second mistake on
   (`glowAfter`) the right tile glows (`data-hint`); the child still taps it himself. Then
   `onMistake` runs, and with `oneTry` the question ends here.
4. On the right tap: the `correct` sound or `onCorrect`, what `announce` asks for, with `echo` the
   repeat in the character's voice, the theme's `correct` timeline and then its `progress` timeline. When the answer finished a stage that is
   not the last one, the theme's `groupDone` phrase and a random praise follow.
5. Only the first attempt at a question is written to the statistics, and nothing with `record: false`.

There is no way to fail a lesson: without `oneTry`, `ask` resolves only on the right answer, and with
it the mechanic goes on to ask again.

### After the last question

When `run` returns, [`src/kit/run-lesson.js`](../src/kit/run-lesson.js) turns the mistakes of the
session into stars, saves the run, says the theme's `win` phrase followed by `win` or `levelUp`,
plays the theme's `win` timeline and shows the stars with two buttons: again and home.

| Mistakes in the session | Stars |
|---|---|
| 0–1 | 3 |
| 2–4 | 2 |
| 5 or more | 1 |

## Theme

A theme is a world: a scene, a tile skin, three phrases and the animations of the moments every
lesson has. It never learns which mechanic or content it is paired with.

| Field | Type | Meaning |
|---|---|---|
| `id` | string | Also the CSS class `theme-<id>` on the stage, which skins the tiles. |
| `cover` | string | Markup of the picture on the menu card. |
| `countable` | `{ icon, collector }` | SVG markup: the thing the `count` mechanic puts on the board, and where counted things go. |
| `phrases` | `{ intro, groupDone, win }` | Each in `uk`, `en`, `cs`. Said at the start, after a finished stage and at the end. Every sentence needs a [recording](#phrases). |
| `build(scene, ctx)` | `=> refs` | Draws the scene once and returns whatever the timelines need. |
| `timelines` | object | See below. |
| `echo` | `{ rate, times }`, optional | The scene has a character that repeats words: the same recording played `rate` times faster and higher, `times` times (default 2), while the `echo` timeline runs. Only an `ask` with `echo: true` uses it. |
| `backdrop` | boolean, optional | The scene also works as a whole screen with the board laid over it. With a mechanic whose `layout` is `'overlay'` the stage gets the class `stage--overlay`; with any other mechanic the scene has its usual part of the screen, so it must look right both ways. |

Each timeline function returns a GSAP timeline; the kit plays it and waits for it.

| Timeline | Arguments | When |
|---|---|---|
| `enter` (optional) | `refs, { group, groups, steps }, ctx` | A stage begins. |
| `approach` (optional) | `refs, { side }, ctx` | Before a question (`session.approach`): something comes up straight ahead or at a side. `correct` and `wrong` must also work when nothing came up. |
| `echo` (optional) | `refs, ctx` | The character repeats what was just said; played while the echo is heard. |
| `correct` | `refs, tile, ctx` | The right tile was tapped. |
| `wrong` | `refs, tile, ctx` | A wrong tile was tapped. |
| `progress` | `refs, info, ctx` | After `correct`: the scene moves one step. |
| `regress` (optional) | `refs, { group, groups, step, steps }, ctx` | A mistake cost a step (`session.stepBack()`): the scene undoes what `progress` showed last. `step` is how many are left. A theme without it simply does not show the step back. |
| `win` | `refs, ctx` | The session is over. |

`info` for `progress`:

| Field | Meaning |
|---|---|
| `group` | Stage in play, from 0. |
| `groups` | How many stages the session has. |
| `step` | Answers given in this stage, from 1. |
| `steps` | Answers this stage needs. A stage may have 2 steps, 20 or more; the display must fit them all. |
| `glyph` | What was just answered. |
| `groupDone` | This answer finished the stage: the big moment. |

Rules a theme keeps: timelines move only transforms and opacity; looping decoration carries the
class `ambient`, which stops for people who asked their device for less motion; the scene sizes
itself with container units (the scene element is a size container named `scene`) and leaves its top
corners free for the two round buttons.

### The themes

| Id | World | A stage is | Thing to count | Collector |
|---|---|---|---|---|
| `pirate` | An octopus in a pirate hat guards treasure chests under the sea. Layers: the light from above, the bubbles, the weeds, the seabed. | A chest with a lock; the last answer opens the lid. | coin | money bag |
| `space` | A launch site on a small moon, with a little alien as ground crew. Layers: the stars, the ringed planet, the moon. | A rocket on the pad; each answer loads fuel, the last one launches it. | star | crate |
| `jungle` | A clearing in the jungle and a hungry little monkey. Layers: the sun, the palms, the clearing. | A meal; each answer adds a banana, a full meal gets eaten and a flower opens. | banana | basket |
| `night` | A meadow at dusk by a lake, where an owlet watches the stars through a telescope. It is a `backdrop`. Layers: the far sky, the sparks, the moon, a cloud, two rows of hills, the lake (which shifts the other way), the meadow. | A constellation; each answer wakes one firefly, and after the last a shooting star crosses and a constellation mark lights at the top. | firefly | jar |
| `winter` | A snowy valley on New Year's night, where elves race motor-sleds. Layers: the sky, the hills, the far trees, the course, the falling snow. | A race against a rival elf; each answer is one gear up, fills the next stop on the road to the flag and gains on the rival, who is passed halfway; the last one crosses the finish and a present lands under the tree (the row at the top counts them). | wrapped present | sled |
| `voyage` | The sea at golden hour, seen from behind the wheel of a pirate ship with a parrot that repeats words. It is a `backdrop`. Layers move with the device around the sea, the island and the deck. | A leg of the voyage; each answer turns the ship and moves the boat on the route map one mark, the last one passes a landmark, and the voyage ends at the island. | fish | barrel |

### Tile skin

Set on `.theme-<id>` in the theme's `theme.css`:

| Variable | Styles | Fallback |
|---|---|---|
| `--tile-bg` | tile background | `--foam` |
| `--tile-fg` | digit colour | `--ink` |
| `--tile-lip` | the lower edge that makes the tile look pressable | translucent black |
| `--board-bg` | background of the whole lesson screen | `--sea-700` |

The gear lever of `shift` takes two more, both optional:

| Variable | Styles | Fallback |
|---|---|---|
| `--knob-bg` | the knob of the lever | `--sun` |
| `--gate-line` | the rail and the grooves of the gate | translucent white |

The ship's wheel of `createWheel` takes three, set by the theme:

| Variable | Styles |
|---|---|
| `--wheel-wood` | the spokes and handles |
| `--wheel-rim` | the rim |
| `--wheel-hub` | the hub and the one marked spoke |

Three more are read elsewhere:

| Variable | Styles | Fallback |
|---|---|---|
| `--ray` | `connect`: the rays between the stars, and the stars and rays of the album | `--sun` |
| `--ground` | a `backdrop` theme on `.stage--overlay`: the height at the bottom that belongs to its ground, in `vh`, from `16vh` to `24vh`; the board ends above it | `22vh` |
| `--stand` | `steer`, in a `backdrop` theme on `.stage--overlay`: how high above the bottom edge the wheel's foot is, for a theme with a deck it can stand on. Never under the safe area and 26px | the end of the board |

The shape of a tile is styled on `.tile__face`, not on `.tile`: the button itself fills its grid
cell so that the target stays big.

## Content

A content set is what is taught.

| Field | Type | Meaning |
|---|---|---|
| `id` | string | |
| `items` | item[] | In their natural order. At least two. |
| `confusables` | id[][] | Groups that look or sound alike; they become the hardest wrong answers. |
| `ordered` | boolean | The items have an order worth learning. Needed by `sequence` and `shift`. |
| `countable` | boolean | The items stand for quantities. Needed by `count`. |
| `long` | boolean, optional | More items than fit a board at once. Only a `long` mechanic gets it, so its names are recorded only in what such a mechanic `speaks`. |

An item:

| Field | Type | Meaning |
|---|---|---|
| `id` | string or number | Unique in the set. |
| `glyph` | string | What a tile shows. |
| `names` | `{ uk, en, cs }` | How it is said, in the dictionary form. Each name, and each sentence it is put into, needs a [recording](#phrases). |
| `value` | number, optional | How many it stands for. Required for every item of a countable set. |
| `turn` | `-1` or `1`, optional | The way a control goes for it: `-1` to the left, `1` to the right. `steer` needs it. |

There are three sets. The two sets of numbers are ordered and countable; `directions` is neither:

| Id | Items | Look-alikes |
|---|---|---|
| `numbers` ([`src/kit/content/numbers.js`](../src/kit/content/numbers.js)) | the numbers 0–10 | 6/9, 2/5, 1/7 and 3/8 |
| `numbers-big` ([`src/kit/content/numbers-big.js`](../src/kit/content/numbers-big.js)) | the numbers 1–20, `long`; the first ten are the items of `numbers` themselves | those of `numbers`, and 16/19, 12/15, 11/17, 13/18, 12/20 |
| `directions` ([`src/kit/content/directions.js`](../src/kit/content/directions.js)) | left and right, each with its `turn` | left/right |

## Services

Mechanics and themes get their services as `ctx`; they never import them. That is what makes each
part testable and swappable on its own.

| Service | Source | Use |
|---|---|---|
| `ctx.i18n` | [`src/engine/i18n.js`](../src/engine/i18n.js) | language and phrases |
| `ctx.voice` | [`src/engine/voice.js`](../src/engine/voice.js) | speech |
| `ctx.sfx` | [`src/engine/sfx.js`](../src/engine/sfx.js) | sound effects |
| `ctx.progress` | [`src/engine/progress.js`](../src/engine/progress.js) | stars, levels, statistics, settings |
| `ctx.rng` | [`src/engine/rng.js`](../src/engine/rng.js) | random numbers |
| `ctx.tilt` | [`src/engine/tilt.js`](../src/engine/tilt.js) | how the device is held |
| `ctx.isTest` | | `true` in test mode |
| `ctx.speed` | | 1, or the speed-up factor of test mode |

### `ctx.i18n`

| Member | Meaning |
|---|---|
| `lang` | `'uk'`, `'en'` or `'cs'`. |
| `set(lang)` | Switch language and tell the listeners. |
| `t(key, vars)` | A phrase of `STRINGS` as text; for a phrase with variants, the first one. |
| `list(key)` | Every variant of a phrase. |
| `parts(key, vars, variant)` | A phrase cut into pieces for `voice.say`. A piece (a `Part`) is `{ text }`; a variable may itself be a piece, such as `session.itemPart(id)`. |
| `phraseParts(phrase)` | The same for a theme's or a lesson's own `{ uk, en, cs }` phrase. |
| `pick(phrase, vars)` | A `{ uk, en, cs }` phrase as text in the current language. |
| `onChange(listener)` | Returns the function that unsubscribes. |

### `ctx.voice`

| Member | Meaning |
|---|---|
| `say(lang, phrase, { rate, times })` | Says a phrase, cutting short whatever was being said. Resolves `true` when it was spoken to the end. Never rejects and never hangs. `rate` (default 1) plays recordings faster and higher; away from 1 the synthesiser never stands in, so a phrase without recordings resolves `false`. `times` (default 1) says the whole phrase that many times in a row. |
| `stop()` | Stops speaking. |
| `status(lang)` | `'ok'` (the language has recordings, or the device has a voice for it), `'none'` (nothing can speak it) or `'unknown'` (the device lists no voices at all, which some devices do and still speak; only a real attempt can tell). While recordings fail to play, the answer is about the device's own voice. |
| `canSpeak(lang)` | `false` when the child would hear nothing: `status` is `'none'`, or sound is off. |
| `onChange(listener)` | Called when what is known changes: voices load late on some devices, and recordings may stop or start playing. |
| `unlock()`, `watch()` | Called by the app at start-up; a lesson does not need them. |

A lesson never waits for speech without a timer: `say` has one inside. A phrase is played from
recordings when every sentence of it has one and they can be played, otherwise the device's speech
synthesiser says all of it, at 0.85 of the normal rate.

### `ctx.sfx`

| Member | Meaning |
|---|---|
| `play(name)` | One of `tap`, `correct`, `wrong`, `pop`, `whoosh`, `click`, `creak`, `sparkle`, `thud`, `shift`, `skid`, `jingle`, `splash`. An unknown name is ignored. |
| `note(step)` | The n-th note of a C major scale, from 1: counting aloud climbs a ladder of notes. It climbs for three octaves (22 notes), then goes round the top octave. The pitch alone is `noteFrequency(step)`, exported by the same file. |
| `fanfare(big)` | A short rising tune for a finished stage; `big` adds the top notes for the final win. |
| `names` | The list of names `play` knows. |

All sound effects are synthesised; there are no files for them. Everything is silent when the parent
switched sound off.

### `ctx.progress`

| Member | Meaning |
|---|---|
| `lesson(lang, lessonId)` | `{ stars, level, plays, threeStarRuns }`, zeros for a lesson never played. |
| `recordRun(lang, lessonId, { stars, levels })` | Saves a finished session; returns `{ best, levelUp, level }`. |
| `setLevel(lang, lessonId, level)` | Sets the level by hand and starts the count toward the next one over. |
| `recordAnswer(lang, contentId, expected, chosen)` | For the first attempt at a question only. |
| `collect(set, id)` | Something was found and is kept: counts it and returns `true` the first time. One collection for all languages. |
| `collection(set)` | `{ [id]: times }`. |
| `itemStats(lang, contentId)` | `{ [id]: { seen, ok } }`, what the picker reads. |
| `confusions(lang, contentId)` | `[{ expected, chosen, count }]`, most frequent first. |
| `settings()`, `setSetting(key, value)` | `sound`, `lang` and `tilt`. |
| `reset()` | Forgets stars, levels and statistics in every language, and every collection; settings stay. |
| `reload()` | Reads the storage again and tells the listeners. The shell calls it when another tab of the app has saved. |
| `onChange(listener)` | Called after a `reload()`; returns the function that stops listening. The menu and the parent corner redraw from it. |

### `ctx.rng`

`next()` gives a number in [0, 1), `int(bound)` an integer below the bound, `pick(items)` one item,
`shuffle(items)` a shuffled copy, `weighted(items, weights)` one item by weight (zero means never).
Use it instead of `Math.random`: a seeded generator makes behaviour repeatable in unit tests.

### `ctx.tilt`

How the device is held, and a "camera" that can look aside by itself. The two add up to one lean,
`{ x, y }`, each from -1 to 1: `x` is positive when the right edge goes down, `y` when the top edge
goes away. It is decoration only: nothing in a lesson may depend on it.

| Member | Meaning |
|---|---|
| `status()` | `'on'`, `'off'` (the parent's switch), `'needs-permission'` (the device gives the sensor only after a tap on a button, iOS) or `'unsupported'` (no sensor, or the person asked for less motion). |
| `request()` | Asks the device for its sensor. Call it straight from a `click` of a real button; resolves `true` when the sensor is read from then on. |
| `subscribe(listener)` | Hear the lean now and whenever it changes; returns the function that stops. |
| `sway({ x, y, duration })` | A GSAP timeline in which the camera looks aside and comes back (default 0.9 s). Empty with the parent's switch off. |
| `set(x, y)` | Hold the camera aside for good (`?tilt=x,y`, tests). |

The sensor is read only while somebody listens, the page is on screen and the switch is on. The way
the device is held slowly becomes the new rest, so any way of holding it ends up level. A device that
lies still costs no frames. For people who asked for less motion the sensor is not read and `sway` is
empty; in test mode the same holds.

## Scope

A scope owns the timers, listeners and pending waits of one screen. A lesson is written as plain
`await` steps; when the child goes home in the middle of one, the awaited promise rejects with
`Aborted` and the lesson simply ends. Source: [`src/engine/scope.js`](../src/engine/scope.js).

| Member | Meaning |
|---|---|
| `delay(ms)` | A promise that resolves after the time, or rejects with `Aborted` when the screen closes. |
| `timeout(fn, ms)` | Runs `fn` later; returns the function that cancels it. |
| `wait(promise)` | Waits for the promise, but stops waiting when the screen closes. |
| `on(target, type, handler, options)` | Adds an event listener that is removed with the screen. |
| `add(cleanup)` | Registers anything else to undo; returns a function that undoes it early. |
| `disposed` | `true` once the screen closed. |
| `dispose()` | Called by the kit when the screen closes. |

Use `scope.delay` and `scope.timeout` instead of `setTimeout`: they are shortened in test mode and
never fire into a screen that is gone.

## Helpers

| Helper | From | Meaning |
|---|---|---|
| `createTiles(items)` | [`src/kit/ui/tile.js`](../src/kit/ui/tile.js) | Returns `{ grid, tiles }`: the grid element and a `Map` from item id to its button. |
| `createTile(item)` | the same file | One answer button, for a mechanic that lays them out itself. |
| `createWheel({ left, right, surface, accepts, ctx, scope })` | [`src/kit/ui/wheel.js`](../src/kit/ui/wheel.js) | A ship's wheel on a spring between two buttons; returns `{ element, tiles, ready(again), stiff(side) }`. The child drags anywhere on `surface` or taps a button: both press the button, so whoever listens to `tiles` need know nothing about turning. One pull gives one answer, the next only after the wheel was back in the middle. A pull made while `accepts()` is false (`session.open`) is not lost: held till `ready` is called (from `onReady`), it counts then. After a mistake the same hand may turn back and over to the other side. |
| `layer(name, depth, ...children)` | [`src/kit/ui/layer.js`](../src/kit/ui/layer.js) | A layer of a scene's picture; see [Depth](#depth). |
| `h(tag, props, ...children)` | [`src/engine/dom.js`](../src/engine/dom.js) | Builds an element. `props`: `class`, `text`, `html`, `attrs`, `data`, `style`. |
| `icon(svg, className)` | the same file | One of our SVG strings inside a box that CSS sizes. |
| `onTap(element, handler)` | the same file | The tap handling every button uses; returns the function that stops listening. Just before the handler the button gets a `tapped` event, for a control that moves with it. |
| `cancelPress()` | the same file | Lets go of the pressed button without running its action: the finger turned out to be dragging. |
| `onHold(element, ms, handler)` | the same file | Runs the handler after a hold; used for the parents' gear. |
| `play(scope, timeline)` | [`src/kit/anim.js`](../src/kit/anim.js) | Plays a timeline to its end; leaving the screen kills it. |
| `pop(target)`, `wobble(target)` | the same file | The stock "right" bounce and "not this one" shake. |
| `gsap` | the same file | Import GSAP from here. |

`onTap` is made for small children: the press shows at once and the action runs on release; only
one button can be pressed at a time, so mashing with both hands does one thing; a palm resting on
the screen does not block the button under the other finger; lifting the finger up to 24 px outside
the button still counts. A press whose release never comes does not swallow the next tap: a thumb
left lying on a button is given up after 3 seconds, and a press cut short by the app going to the
background is given up at once. Anything tappable uses it instead of a `click` listener.

Icons are imported as SVG strings: `import banana from '~icons/fluent-emoji-flat/banana'`.

### Frames

[`src/kit/flow/frames.js`](../src/kit/flow/frames.js) shows more things than a screen holds at a size
a finger can hit: points on a 100 × 100 field are cut into runs, and each run is shown on its own.
Pure geometry, with no DOM.

| Function | Meaning |
|---|---|
| `frames(points, boxes, star, { max, from })` | The runs, as indexes into `points`, such that every run fits every box with stars of `star` px apart. `max` points in a run (default 8; a figure with one or two more stays whole when it fits). The cut has the fewest runs there can be, and of such cuts the one whose smallest run is the largest, so the camera does not fly for one star alone when its neighbours can share. `from`: the points before this index are done, cut only the rest. |
| `frameView(points, run, box, star)` | The view of one run, with the point before it, which the next line starts from. |
| `viewOf(points, box, star)` | The view `{ k, cx, cy }` that shows these points as large as the box allows. |
| `place(point, view)` | Where a point is on screen, in px from the middle of the box. |
| `closest(points)` | The smallest distance between any two of them. |

### Album and figure pictures

[`src/kit/ui/album.js`](../src/kit/ui/album.js): `createAlbum(figures, found, { scope })` returns a
grid of small marks, with `element`, `show()`, `hide()` and `find(ids, onLand)` (figures just found
land in their places and get `data-new`). A found figure is its picture under rays, another one only
its faint stars; every place is a faint round window. `connect` hides the album again before the win
screen, which has stars of its own to show.
`figureMark(figure, found)` is one such mark as SVG, `gridFor(count, box)` the grid that gives the
biggest squares. Nothing in an album can be tapped, and a screen reader does not see it.

[`src/kit/figure-picture.js`](../src/kit/figure-picture.js): `fitArt(svg, attrs)` makes a figure's
picture fill the 100 × 100 field inside a bigger SVG; `figurePicture(figure, options)` draws a figure
for the `#/dev/figures` page and `npm run figure`.

### Depth

[`src/kit/lean.js`](../src/kit/lean.js): `attachLean(element, { ctx, scope })` writes the lean of
`ctx.tilt` to `--lean-x` and `--lean-y`, each from −1 to 1, and only when it changes. The lesson
screen calls it on the stage.

The two numbers go on the elements that ask for them, not on the stage:

| Class | The element |
|---|---|
| `depth` | shifts by itself, by its `--depth` of a `--lean-range`: `0.2` a little, `1` all of it, a negative number the other way. GSAP must animate a child of it, never the element. |
| `depth depth--ground` | the same, but hardly up or down (a quarter): the ground and whatever stands on its line. Layers that share a ground line must all have it, or a gap opens between them. |
| `leans` | only knows the numbers and uses them in its own CSS. The face of every tile has it, for a theme whose tiles catch the light. |

`--lean-range` is how far a layer of depth 1 goes for a full lean: `4.5vmin`, set in
[`base.css`](../src/app/styles/base.css), and inside a scene never more than `6cqmin` of the scene
itself ([`stage.css`](../src/app/styles/stage.css)), because a scene may be a third of the screen.
The picture leans all the way at a tilt of 12° (`FULL_DEGREES` in
[`src/engine/tilt.js`](../src/engine/tilt.js)).

Every theme builds its scene from layers with `layer(name, depth, ...children)`, or
`layer(name, { depth, ground: true }, ...children)` for the ground: a box exactly as large as the
scene, so the percents and container units of what is inside mean what they meant without it. Rules
of a layered scene:

- The timelines animate what is inside a layer, never the layer.
- What flies from one place to another lies in the layer of both places. If the target stands still
  (a row at the top), the flight measures its way when it leaves, and no `sway` runs meanwhile.
- A row that counts progress stays out of every layer: it must stand still.
- A band that runs from edge to edge reaches out by `--slide` to the sides and `--sink` below, both
  set on the layer: `inset: auto calc(var(--slide) * -1) calc(var(--sink) * -1)` and
  `height: calc(<its height> + var(--sink))`.
- Whoever stands near an edge keeps `var(--slide)` away from it, or a lean cuts them off.
- A layer is a stacking context: what must be painted over a row comes after that row in the scene.

An element added later gets the lean the picture has. The numbers are not handed down to what is
inside such an element (`@property` in [`base.css`](../src/app/styles/base.css) registers them
so): a child or a pseudo-element that needs them asks with `--lean-x: inherit`. This is what keeps a
leaning picture cheap. A property on the stage made the browser work out the style of the whole
screen on every frame of a lean, about three times the work.

## State attributes and CSS hooks

These attributes are set by the kit and styled in CSS. A mechanic or a theme may style them, and
must not set the ones the kit owns. The attributes that only tests read are listed in
[development.md](development.md#test-mode).

| On | Attribute or class | Set when |
|---|---|---|
| `.stage` | `theme-<id>`, `mech-<id>` | always; `mech-custom` when the lesson has `mount` and no known mechanic |
| `.tiles` | `data-count` | the number of tiles in the grid |
| `.tile` | `data-value` | the item id |
| `.tile` | `data-wide` | the glyph has more than one character ("10") |
| `.tile`, any `onTap` button | `data-pressed` | a finger is down on it |
| `.tile` | `data-wrong` | during the reaction to a wrong tap |
| `.tile` | `data-hint` | the right answer glows, from the second mistake on |
| `.tile` | `data-ahead` | tapped ahead of the scene (an ask with `ahead`): pressed in until its turn comes |
| `.tile` | `data-done` | `sequence`, `shift`, `connect`: answered and out of play; `shift` takes it off again when a step back returns that gear |
| `.tile` | `data-point` | `connect`: the tile is a point of a drawing; with `data-done` a theme may dress it as a mark |
| `.tile__face`, a theme's own elements | `leans` | the element is told the lean (`--lean-x`, `--lean-y`); see [Depth](#depth) |
| a theme's layers (`.layer`), `.album` | `depth`, `depth--ground` | the element shifts as the device leans; see [Depth](#depth) |
| `.stage` | `stage--overlay` | an `overlay` mechanic in a `backdrop` theme: the board lies over the scene |
| `.sky` | `data-figure`, `data-joined` | `connect`: the id of the figure; the figure is closed |
| `.sky__spot` | `data-later` | `connect`: a star the camera has not come to, out of sight |
| `.album` | `data-shown` | the album is in sight |
| `.album__cell` | `data-figure`, `data-found`, `data-new` | the figure, that it was found, and that it was found in this session |
| `.gate__stem` | `data-side` | `shift`: 0 or 1, the side of the rail its slot is on |
| `.gate__plate` | `data-wide` | `shift`: the number on the knob has more than one character |
| `.gate__knob` | `data-neutral` | `shift`: the lever is in no gear; it is drawn small and without a number |
| `.strip__cell` | `data-gap`, `data-found` | `sequence`: the hidden item, and the moment it was found |
| `.countable` | `data-counted` | `count`: this thing was counted and moved aside |
| `.pile` | `data-rows` | `count`: 1 or 2 rows |
| `.hud` | `data-voice` | `on` or `off`: whether the task can be heard |
| `.hud-target` | `data-long` | the task shown on screen is longer than two characters ("1 → 10"); it shrinks to fit a narrow scene |
| `.win` | `data-level-up` | the session opened a new level |
| `.win` | `data-ready` | its two buttons have arrived; until then they take no taps |
| `.card` | `data-stars`, `data-level` | the best stars and the level, from 0, in the chosen language |
| `.card__pip` | `data-on` | this level is reached |
| `.win__star` | `data-lit` | this star was earned |

`shift` builds its board from `.gate`: the rail `.gate__rail`, a groove `.gate__stem` to each slot, and
the lever `.gate__knob`, in it `.gate__mover` (what GSAP carries along the gate), `.gate__ball` and the
number plate `.gate__plate`. The rail runs down, or across on a wide board. `.stage.mech-shift` sets
the split of the screen: upright, the board gets the room `count` gets; held sideways, the gate
stands as a narrow column (the slots read 1 2, 3 4 from the top) and the scene takes about two
thirds of the width. Only a screen too low for five rows of slots (under 346 px) lays the gate
across, and one of 340 px or lower gives it most of the width.

Shared custom properties from [`src/app/styles/base.css`](../src/app/styles/base.css): the colours
`--sea-900`, `--sea-700`, `--sea-500`, `--sea-300`, `--foam`, `--ink`, `--sun`, `--sun-deep`,
`--coral`, `--mint`; `--tap`, the size of a round button, never less than 64 px; and the safe-area
insets `--safe-t`, `--safe-r`, `--safe-b`, `--safe-l`.

Depth is the class `depth`, from the same file: a layer shifts with the lean, `--depth: 1` (the
default) a whole `--lean-range` (`4.5vmin`), a smaller number less, a negative one the other
way. GSAP must not animate a `.depth` element itself, only a child of it: it writes `translate: none`
inline, which switches the shift off. The `.album` block is styled in
[`src/app/styles/stage.css`](../src/app/styles/stage.css).

## Phrases

Every phrase of the app lives in [`src/strings.js`](../src/strings.js) in `uk`, `en` and `cs`, with
the same placeholders in each. A spoken phrase must work with any item name in its dictionary form,
so no phrase may need a number to agree with a noun. A spoken phrase is recorded sentence by
sentence, so one sentence holds at most one changing word: "Це {got}. А шукаємо {want}." is fine,
"Це {got}, а шукаємо {want}." is not.

A phrase of `STRINGS` that is said aloud is also listed in `SPOKEN`, in the same file, with its tone,
which tells the narrator how to read it:

| Tone | For |
|---|---|
| `task` | a task |
| `count` | the bare name of an item |
| `found` | the "yes" after a right answer |
| `hint` | after a mistake |
| `cheer` | praise and wins |
| `invite` | the opening line of a world or a topic |

The names of content items get `count`; a theme's `intro` gets `invite`, its `groupDone` and `win`
get `cheer`. The same sentence cannot have two tones.

| Key | Placeholders | Said by |
|---|---|---|
| `find` | `{name}` | `choose`: the task |
| `found` | `{name}` | after a right answer |
| `wrongHint` | `{got}`, `{want}` | the default hint after a mistake |
| `countUp`, `countDown` | `{name}` | `sequence`: the task of an `order` round; `shift`: the task of a stage |
| `nextIs` | `{name}` | `sequence`, `shift` and `connect`: the nudge after a pause; `shift`: also after a lost step; `connect`: also the first item, and every item from `nameFrom` on |
| `joinInOrder` | | `connect`: the task of a figure |
| `stepBack` | `{got}` | `shift`: the hint when a mistake costs a step |
| `missing` | | `sequence`: the task of a `missing` round |
| `howMany` | | `count`: the task |
| `countAgain` | `{got}` | `count`: the hint after the first mistake |
| `countTogether` | | `count`: the hint after later mistakes |
| `praise` | | after a finished stage that is not the last one; eight variants, one picked at random |
| `win`, `levelUp` | | the end of a session |
| `steer` | `{name}` | `steer`: the task, and after a mistake |
| `thatWas` | `{got}` | `steer`: the start of the hint |
| `danger` | `{name}` | `steer`, with `away`: the task |
| `topicNumbers`, `topicDirections` | | the menu: the name of the section |

A theme adds its own `intro`, `groupDone` and `win`. The remaining keys in the file name controls
for screen readers and label the parent corner.

[`src/kit/voice-lines.js`](../src/kit/voice-lines.js) builds the list of every sentence the game
can say, in each language, from `STRINGS` and `SPOKEN`, the content sets, the themes' phrases and the
names of the figures. A set is put only into the phrases that the mechanics able to teach it `speaks`, so each
new name of `numbers-big` costs four sentences in each language: the bare name, `nextIs` and the two
sentences of `wrongHint`. Each figure costs one.
Each of them has a recording. Whoever adds or rewords a phrase, a theme or a content set makes the
recordings before publishing: `tests/unit/voice-clips.test.js` fails while a sentence has none, or a
recording has no sentence. How to make them is in [development.md](development.md#recorded-voice).

## Saved data

Everything the app remembers is one JSON value in `localStorage` under the key `chai:v1`. Nothing
leaves the device. Source: [`src/engine/progress.js`](../src/engine/progress.js).

```json
{
  "v": 1,
  "settings": { "sound": true, "lang": "uk", "tilt": true },
  "langs": {
    "uk": {
      "lessons": {
        "numbers-lock": { "stars": 3, "level": 1, "plays": 4, "threeStarRuns": 0 }
      },
      "items": {
        "numbers": {
          "6": { "seen": 5, "ok": 4, "mix": { "9": 1 } }
        }
      }
    }
  },
  "collections": { "figures": { "fish": 2, "owl": 1 } }
}
```

| Field | Meaning |
|---|---|
| `settings.sound` | The parent's switch for sound and voice. Default `true`. |
| `settings.tilt` | The parent's switch for the picture that leans with the device. Default `true`. |
| `settings.lang` | The chosen language. `null` until a flag is tapped; until then the app uses the first device language it supports, and Ukrainian when none matches. |
| `langs.<lang>` | Stars, levels and answer history are separate for every language. |
| `lessons.<id>.stars` | The best result so far, 0 to 3. |
| `lessons.<id>.level` | The level the menu opens, from 0. |
| `lessons.<id>.plays` | Finished sessions. |
| `lessons.<id>.threeStarRuns` | Three-star sessions on the current level; the second one raises the level and resets this to 0. |
| `items.<contentId>.<itemId>.seen` | First attempts at questions that asked for this item. |
| `items.<contentId>.<itemId>.ok` | How many of them were right. |
| `items.<contentId>.<itemId>.mix` | What was tapped instead, and how many times. |
| `collections.<set>.<id>` | How many times a thing was found; `figures` is the album. Shared by all languages. |

Saved data that cannot be read, or has another `v`, is ignored and the app starts fresh. When the
browser forbids `localStorage` the app keeps everything in memory for the visit.
