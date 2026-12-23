# Chai — game lessons for a five-year-old

Touch-only web app (tablet + phone, both orientations). Menu → topic → lessons. Vite, plain JS with
JSDoc types, GSAP, ZzFX, Web Speech, PWA. Published at https://metelyoff.github.io/chai/ (public repo).

Reply to the user in Ukrainian.

## Hard rules

- **A lesson is `mechanic × theme × content`.** New lessons are a config in `src/lessons/` built with
  `defineLesson`. Game logic lives in `src/kit/mechanics`, looks and sounds in `src/kit/themes`, what is
  taught in `src/kit/content`. A theme never knows which mechanic or content it is paired with.
- **The child cannot read.** Everything is voice and pictures. Every phrase exists in `uk`, `en`, `cs`.
  Phrases never need a number to agree with a noun (say "Знайди сім", not "сім бананів").
- **The game speaks with recordings**, one MP3 per sentence in `src/assets/audio/<lang>/`; the
  device's synthesiser is only the spare. A sentence has at most one changing word. A new or
  reworded sentence is recorded with `npm run voice` (steps in the `new-lesson` skill). Recording
  spends the user's ElevenLabs credits: say how many sentences and credits, and ask first.
- **Kid rules are not optional.** Read the `kids-lesson-design` skill before touching a lesson, a
  mechanic, a theme or the menu.
- **Animate only `transform` and `opacity`.** No SVG filters, no layout animation.
- **Never wait for speech without a timeout.** Use `voice.say()`; it always resolves.
- **Privacy.** The repo and site are public: no child's name or photo, no analytics, no network
  requests at play time. Progress stays in `localStorage`.
- **Plugins and skills are enabled for this folder only** (`.claude/settings.local.json`, `--scope
  local`). Never install one at user or account level, and never from an in-chat plugin card.
- Commit and push only when the user asks.

## Commands

| | |
|---|---|
| `npm run dev` | dev server; `#/dev` lists every mechanic × theme × content combination |
| `npm run typecheck` | JSDoc types through `tsc --noEmit` |
| `npm run test` | Vitest: engine logic and contract tests |
| `npm run build && npm run e2e` | Playwright against the built app (Pixel 7, iPhone 13, iPad) |
| `npm run new:lesson`, `npm run new:theme` | generators; run without arguments for usage |
| `npm run voice` | recordings: `-- --todo` lists the sentences without one; run without arguments for usage |

`?test=1` puts the expected answer in `data-expected` on the stage and speeds animations up.

Documentation for people is `README.md` and `docs/`. When behaviour, a setting, a command or a lesson
changes, update the page that owns it; `tests/unit/docs.test.js` fails on a dead link or path and on a
lesson, mechanic or theme that is not described.

## Which skill when

Call the skill before starting that kind of work. If a skill is not loaded in the session, say so and
follow `kids-lesson-design` instead.

| When | Skill |
|---|---|
| New lesson, theme, mechanic or content set | `new-lesson` (it calls the others in order) |
| Inventing a lesson or a theme | `superpowers:brainstorming`; Game Trend `brainstorming-game-ideas`, `evaluating-game-ideas` |
| Pedagogy, levels, hints | `kids-lesson-design`; Education packs `edu-core`, `edu-experiential` |
| Scenes, menu, visual style | `frontend-design` |
| Layout, CSS, motion, performance | `frontend-ui-engineering` |
| Sounds and melodies | `audiorective` |
| Engine logic | `superpowers:test-driven-development`; on failures `superpowers:systematic-debugging` |
| Reviewing a finished screen | `impeccable` on the running app: `critique`, then `audit`; `polish` for the fixes the user picked. `visual-critique` (`critique-screen`) when there are only screenshots |
| Before every push | `superpowers:verification-before-completion` |
| The child's drawings → game art | `drawing-to-svg` (local; the photo never leaves this machine or enters the repo) |
| Writing or changing a project skill | `skill-creator` |

Do not run `superpowers:writing-plans` or `superpowers:executing-plans` for small changes.

`impeccable` is here to review, not to design: scenes and the menu are still designed with
`frontend-design` and `kids-lesson-design`, and it does not get a `PRODUCT.md` or `DESIGN.md` unless
the user asks. Its taste findings are written for adult products (on the menu it flags the sea
background's circles as a "cyan gradient" and the chunky card shadows, both deliberate): where one
disagrees with the kid rules, the kid rules win, and a detector rule is silenced only when the user
says so.
