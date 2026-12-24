---
name: new-lesson
description: The step-by-step way to add something playable to this app - a new lesson, a new theme (world), a new mechanic (what the child does), a new content set (letters, colours, shapes, animals) or a new figure to join dot to dot (a constellation, a picture made of points). Use it whenever the user asks for a new lesson, game, level, topic or world, wants an existing lesson changed in how it plays, or asks to publish one of the showcase combinations, even if they only say "add something about letters" or "make a dinosaur one".
---

# Adding a lesson, a theme, a mechanic, a content set or a figure

A lesson here is three independent parts:

| Part | Answers | Lives in |
|---|---|---|
| mechanic | what does the child do? | `src/kit/mechanics/<id>.js` |
| theme | what does it look and sound like? | `src/kit/themes/<id>/` |
| content | what is being taught? | `src/kit/content/<id>.js` |

A lesson is a short config in `src/lessons/<id>.js` that names one of each and lists its levels.
Because the parts know nothing about each other, a new theme works with every mechanic at once,
and a new content set works in every theme. Keep it that way: when a lesson seems to need a
special case inside a theme or a mechanic, the special case belongs in the lesson's `levels`,
or it is a new mechanic.

A fourth kind of part is shared by lessons instead of belonging to one: a **figure**, a picture
made of points to join (`src/kit/figures/<id>.js`). A level asks for figures by id or by group and
size, so a new figure joins every lesson it fits by itself.

First decide which of the five you are adding. Most requests are just a lesson.

## Before anything: design it

Read the `kids-lesson-design` skill and answer its "Inventing a new lesson" questions in a few
lines, to the user, before writing code. If the idea is still open ("something with letters"),
use `superpowers:brainstorming` (and Game Trend's `brainstorming-game-ideas`) to get to two or
three concrete options and let the user pick. A skill that is not loaded in this session: say
so and go on with `kids-lesson-design` alone.

## A new lesson from existing parts

1. `npm run new:lesson -- <id> --mechanic <m> --theme <t> --content <c>` (`--topic` if it differs
   from the content's id). The id starts with the topic: `numbers-rocket`, `letters-lock`.
2. In the new file: the title in `uk`, `en`, `cs`, and the levels. The settings a level may
   change are documented at the top of the mechanic's file. Level 1 lets him succeed at once;
   each next level adds exactly one new thing. Give every level a `note` in `uk`, `en`, `cs`:
   one short sentence that tells a parent what the level is ("The same digits, shuffled"). The
   parent corner shows it under the level buttons, because two levels can look alike on screen;
   `defineLesson` refuses a level without it.
3. `npm run dev`, open `#/dev`, play every level: phone-sized, portrait and landscape, then once
   with deliberate mistakes to hear the hints, then with sound switched off in the parent corner.
4. `npm run typecheck && npm run test && npm run build && npm run e2e`. The contract tests and the
   play-through test pick the lesson up by themselves; add a test only for behaviour that is new.
5. Review the finished screens, phone and tablet, with `impeccable` (`critique`, then `audit`) on
   the running app, or with `visual-critique` (`critique-screen`) from screenshots. Both are
   written for adult products: where a finding disagrees with `kids-lesson-design`, the kid rules
   win.

## A new theme

1. `npm run new:theme -- <id>`. The result is plain but complete and already playable.
2. Decide the world with the user in one sentence: who lives there, what the goal of a stage is,
   what "one step closer" looks like. Use `frontend-design` for the look.
3. `scene.js` and `theme.css`: draw it. Icons come from `~icons/fluent-emoji-flat/<name>`
   (check the name exists in `node_modules/@iconify-json/fluent-emoji-flat/icons.json`); anything
   missing is your own flat SVG, or the child's drawing traced with the `drawing-to-svg` skill.
   Original characters only. Size with container units and keep the top corners free for the two
   round buttons. `frontend-ui-engineering` for layout and motion.
   - **Depth.** Every scene is built from layers, far to near, with `layer(name, depth, ...children)`
     from `src/kit/ui/layer.js` (`{ depth, ground: true }` for the ground and what stands on its
     line): at least the sky, a middle and the ground. The row that counts progress stays outside
     them, bands that run edge to edge reach out by `--slide` / `--sink`, and whoever stands near
     an edge keeps `var(--slide)` away from it (rules: `docs/kit-reference.md`, Depth). Add the
     scene to `SCENES` in `tests/e2e/tilt.spec.js`. A layer has the class `depth` and a number
     `--depth` and leans with the device
     (positive with the tilt, negative against it, as water mirrors the sky). A timeline may also
     sway the picture for a moment with `ctx.tilt.sway({ x, y, duration })`, so depth shows on a
     device that lies on a table too. The lean uses the CSS `translate` of the layer: let GSAP
     animate a child of it, never the layer itself. An element that wants the lean for a look of
     its own (a glint) takes the class `leans` and reads `--lean-x` / `--lean-y`; the face of every
     tile has it. The two numbers are set on those elements only and not handed down, because that
     is what keeps a leaning picture cheap on an old tablet: a child or a pseudo-element asks for
     them with `--lean-x: inherit`.
   - **A whole-screen world.** `backdrop: true` in `theme.js` lets a mechanic lay its board over the
     scene (`stage--overlay`) instead of under it. Set `--ground` on `.stage.theme-<id>.stage--overlay`
     to the height the board must leave free at the bottom, keep the middle of the picture calm
     (answers lie over it), and tell the story at the edges. The same scene still has to look right
     as the top part of the usual split screen: other mechanics use it that way.
4. `theme.js`: the three phrases in three languages, each a whole sentence with nothing changing
   in it (they get recorded, see "Recording what the game says"); the timelines `correct`, `wrong`, `progress`,
   `win` and usually `enter`. `progress` gets `{ group, groups, step, steps, glyph, groupDone }`:
   a step moves the scene a little, `groupDone` is the big moment. A stage may have 2 steps or 20
   and more, so the progress display must fit any number (rows that shrink, as the generator's do). Sounds: `ctx.sfx.play(name)`, `ctx.sfx.note(n)`,
   `ctx.sfx.fanfare()`; `audiorective` when a new sound is needed.
5. Tile skin: the `--tile-*` variables on `.theme-<id>`, and `.tile__face` for the shape.
   One trap: GSAP writes `translate: none; rotate: none; scale: none` inline on every element it
   animates, so the CSS properties `translate`, `rotate` and `scale` stop working there. Anything
   placed or flipped with them needs a wrapper (GSAP moves the inside) or goes on a child.
   A second one: `from` and `fromTo` placed later in a timeline jump to their start state the
   moment the timeline is built. Give them `immediateRender: false`.
   A tile with `data-point` is a point of a drawing: once it is `data-done` it is a small mark on
   the picture, and the theme may dress it (`.tile[data-point][data-done]`). `--ray` colours the
   rays between points and the marks of an album. Style these hooks, never a mechanic's own classes.
6. Play the theme in `#/dev` with **every** mechanic, not only the one you have in mind.

## A new content set

1. Copy `src/kit/content/numbers.js`. Each item: `id`, `glyph` (what a tile shows), `names` in three
   languages, `value` if it stands for a quantity. Set `ordered` and `countable` honestly: they
   decide which mechanics will accept the set. `confusables` lists what gets mixed up.
2. Names are in the dictionary form. Read every spoken phrase in `src/strings.js` with a few of
   the new names in place of `{name}`, in all three languages. If one sounds wrong, the phrase
   needs rewording for everybody, not a special case. Every name is then recorded on its own and
   inside every sentence that names an item: about seven recordings for each item and language.
   A set with many items is marked `long: true`. Only mechanics made for long sets (`long: true`)
   accept it, and it is recorded only in the sentences those mechanics say (`speaks`): about four
   recordings for each item and language. That is what keeps a set of twenty, or a hundred, affordable.
3. Add the topic to `src/topics.js` (and its title to `src/strings.js`) if it is a new menu section.
4. The contract tests check the rest.

## A new mechanic

Only when no existing mechanic can express the activity.

1. Copy the closest file in `src/kit/mechanics/`. Document the level settings at its top.
2. `supports(content)` says which content it can teach. Optional fields say more, and each has its
   reason: `long: true` when it can play a set of many items (then list in `speaks` the phrases with
   an item's name it really says, so nothing else gets recorded for long sets); `layout: 'overlay'`
   when its board lies over a whole-screen scene; `defaults` for level settings, so it also plays in
   the showcase with any content; `check(level, content)` returns what is wrong with a level's
   settings, so that a level nothing fits is caught by `npm run test` and not by the child.
3. In `run(game)`: build the tiles with `createTiles`, call `session.start({ groups })`, and for
   every stage `session.beginGroup({ steps })` then `session.ask(...)` once per step. `ask` does
   the speaking, the hint ladder, the pause after a mistake, the statistics and the theme's
   animations - do not redo any of that in the mechanic.
4. Anything tappable that is not an answer uses `onTap` from `src/engine/dom.js` and is at least 56 px.
5. Add the grid shape for new tile counts in `src/app/styles/stage.css` if needed.
   More things than a small screen holds at 56 px each: show them a few at a time with `frames`
   from `src/kit/flow/frames.js`, as `connect` does. Something to keep between games (found
   pictures, stickers): `ctx.progress.collect(set, id)`, shown with `createAlbum` from
   `src/kit/ui/album.js`. Look in `docs/kit-reference.md` before writing a new part: it lists what
   the kit already has.
6. Test-drive any pure logic (`superpowers:test-driven-development`), then publish one lesson with it.

## A new figure

A figure is a picture and the points that trace its outline, on a field of 100 × 100. It must be
recognisable from its lines, because the picture only comes out of the dark as the points are joined.

1. Pick the picture: an icon from `~icons/fluent-emoji-flat/<name>`, or your own flat SVG.
   `npm run figure -- --trace <icon> --points 12` draws a first outline to start from.
2. Write `src/kit/figures/<id>.js` after `fish.js`: `id`, `group` (levels pick by it), `names` in
   three languages, `closed`, `art`, `points` in the order they are joined. The name is what the
   voice says when the figure is finished, a whole sentence ("Лисиця!"): one recording per language.
   More points make a harder figure, so choose the number for the level it is meant for.
3. `npm run figure -- <id>` draws it into `.figures/` and says what is wrong. Its rules are there
   for a small phone: points far enough apart for 56 px stars, lines that do not cross, at least
   three stars in every part the camera shows. Look at `<id>-lines.png` and ask whether a child
   would name the animal from the lines alone; if not, move points to the features that make it
   that animal (ears, a tail, a horn), not to more detail.
4. `docs/development.md` ("Figures") has the fields and the tool in full.

## Recording what the game says

The game speaks with recordings: one MP3 for every sentence and language, in `src/assets/audio/`.
A sentence that has none is said by the device's synthesiser, in another and poorer voice, in the
middle of a game that otherwise sounds alive. So `npm run test` fails
(`tests/unit/voice-clips.test.js`) until everything the game can say is recorded. A lesson made of
existing parts usually adds nothing; a theme adds its three phrases; a content set adds the most;
a reworded phrase adds itself, in three languages.

1. `npm run voice -- --todo` lists what is missing. Settle the wording with the user before
   recording anything: a sentence that changes afterwards is recorded again.
2. Recording spends credits of the user's voice service. `npm run voice -- --batches` writes the
   tasks and prints how many sentences and about how many credits they take: tell the user both
   numbers and go on when they agree.
3. Run the batches as `--batches` prints them, then `npm run voice -- --collect <folder>` and
   `npm run voice -- --ingest`. `docs/development.md` describes each step. Run every batch once:
   a generation is charged each time, also when its file never arrived. When `--collect` lists
   something as missing, run `--collect` again (that is free) before thinking of a new batch.
4. You cannot hear the result; the user can. They listen on `#/dev/voice` (`npm run dev`) and flag
   what sounds wrong; the page copies the flagged lines. A mispronounced word gets a replacement
   under `say` in `scripts/voice/config.json`. Save the copied lines to a file and record only
   those again: `npm run voice -- --batches --redo <file>`, then collect and ingest as before.

## Done means

- `npm run typecheck`, `npm run test`, `npm run build`, `npm run e2e` are green.
- Played by hand in `#/dev`: both orientations, with mistakes, without sound.
- Every sentence it can say is recorded, and the user has listened to the new ones on `#/dev/voice`.
- The `kids-lesson-design` checklist "Before calling a lesson done" holds.
- It is described for people: a lesson in `README.md` and `docs/parents-guide.md` (parents choose
  lessons from there), a mechanic or a theme in `docs/kit-reference.md`. `npm run test` looks for the
  lesson's English title and for the mechanic's or theme's id, and fails until they are there.
- Nothing was committed or pushed unless the user asked.
