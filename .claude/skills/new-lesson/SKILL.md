---
name: new-lesson
description: The step-by-step way to add something playable to this app - a new lesson, a new theme (world), a new mechanic (what the child does) or a new content set (letters, colours, shapes, animals). Use it whenever the user asks for a new lesson, game, level, topic or world, wants an existing lesson changed in how it plays, or asks to publish one of the showcase combinations, even if they only say "add something about letters" or "make a dinosaur one".
---

# Adding a lesson, a theme, a mechanic or a content set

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

First decide which of the four you are adding. Most requests are just a lesson.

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
4. `theme.js`: the three phrases in three languages; the timelines `correct`, `wrong`, `progress`,
   `win` and usually `enter`. `progress` gets `{ group, groups, step, steps, glyph, groupDone }`:
   a step moves the scene a little, `groupDone` is the big moment. A stage may have 2 steps or 10,
   so the progress display must fit both. Sounds: `ctx.sfx.play(name)`, `ctx.sfx.note(n)`,
   `ctx.sfx.fanfare()`; `audiorective` when a new sound is needed.
5. Tile skin: the `--tile-*` variables on `.theme-<id>`, and `.tile__face` for the shape.
   One trap: GSAP writes `translate: none; rotate: none; scale: none` inline on every element it
   animates, so the CSS properties `translate`, `rotate` and `scale` stop working there. Anything
   placed or flipped with them needs a wrapper (GSAP moves the inside) or goes on a child.
   A second one: `from` and `fromTo` placed later in a timeline jump to their start state the
   moment the timeline is built. Give them `immediateRender: false`.
6. Play the theme in `#/dev` with **every** mechanic, not only the one you have in mind.

## A new content set

1. Copy `src/kit/content/numbers.js`. Each item: `id`, `glyph` (what a tile shows), `names` in three
   languages, `value` if it stands for a quantity. Set `ordered` and `countable` honestly: they
   decide which mechanics will accept the set. `confusables` lists what gets mixed up.
2. Names are in the dictionary form. Read every spoken phrase in `src/strings.js` with a few of
   the new names in place of `{name}`, in all three languages. If one sounds wrong, the phrase
   needs rewording for everybody, not a special case.
3. Add the topic to `src/topics.js` (and its title to `src/strings.js`) if it is a new menu section.
4. The contract tests check the rest.

## A new mechanic

Only when no existing mechanic can express the activity.

1. Copy the closest file in `src/kit/mechanics/`. Document the level settings at its top.
2. `supports(content)` says which content it can teach.
3. In `run(game)`: build the tiles with `createTiles`, call `session.start({ groups })`, and for
   every stage `session.beginGroup({ steps })` then `session.ask(...)` once per step. `ask` does
   the speaking, the hint ladder, the pause after a mistake, the statistics and the theme's
   animations - do not redo any of that in the mechanic.
4. Anything tappable that is not an answer uses `onTap` from `src/engine/dom.js` and is at least 56 px.
5. Add the grid shape for new tile counts in `src/app/styles/stage.css` if needed.
6. Test-drive any pure logic (`superpowers:test-driven-development`), then publish one lesson with it.

## Done means

- `npm run typecheck`, `npm run test`, `npm run build`, `npm run e2e` are green.
- Played by hand in `#/dev`: both orientations, with mistakes, without sound.
- The `kids-lesson-design` checklist "Before calling a lesson done" holds.
- It is described for people: a lesson in `README.md` and `docs/parents-guide.md` (parents choose
  lessons from there), a mechanic or a theme in `docs/kit-reference.md`. `npm run test` looks for the
  lesson's English title and for the mechanic's or theme's id, and fails until they are there.
- Nothing was committed or pushed unless the user asked.
