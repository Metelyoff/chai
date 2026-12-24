# Architecture

How the app is put together and why. For the exact contracts see
[kit-reference.md](kit-reference.md); for commands and tests see [development.md](development.md).

## The one idea

A lesson is three independent parts:

| Part | Answers | Example |
|---|---|---|
| mechanic | What does the child do? | hear a number and find it |
| theme | What does it look and sound like? | a pirate cove with treasure chests |
| content | What is being taught? | the numbers 0–10 |

A lesson file only names one of each and lists its levels. None of the three parts knows the other
two: a theme hears "a stage begins", "right", "wrong", "one step done", "one step lost", "all done" and nothing
about numbers or tiles; a mechanic asks questions and never touches the scene.

That is what makes new lessons cheap. A new theme works with every mechanic the day it is drawn, a
new content set works in every theme, and a lesson is a short config. Today there are
six mechanics, six themes and three content sets. A mechanic takes only the sets it can teach (the
numbers to twenty, for one, are `long` and go only to the mechanic made for them), and of the
combinations that work six are published as
lessons. The rest can be played from the showcase at `#/dev` before deciding to publish one.

## Layers

```
index.html
  +-- src/main.js                     loads the styles, calls startApp()
        +-- src/engine/shell.js       creates the services, owns the routes
              |
              +-- #/              src/app/menu.js
              |                     +-- src/app/parent-corner.js
              |
              +-- #/lesson/<id>   src/kit/run-lesson.js
              |                     +-- mechanic   src/kit/mechanics/<id>.js
              |                     +-- theme      src/kit/themes/<id>/theme.js
              |                     +-- content    src/kit/content/<id>.js
              |                     +-- session    src/kit/flow/round.js
              |
              +-- #/dev           src/app/dev-showcase.js   (not in the published build)
```

| Folder | Holds | Knows about |
|---|---|---|
| `src/engine/` | Services with no game in them: language, voice, sounds, progress, random numbers, router, touch handling, the catalogue, offline updates. | nothing above it, except that `shell.js` wires everything together |
| `src/kit/` | The lesson constructor: the session every lesson shares, the mechanics, the themes, the content sets, the figures, the lesson screen. | the engine |
| `src/app/` | The menu, the parent corner, the showcase and the shared styles. | the engine and the catalogue |
| `src/lessons/` | One config per lesson. | `defineLesson` only |

Two more files sit beside them: `src/strings.js` holds every phrase in three languages and
`src/topics.js` lists the menu sections.

Services are created once in [`src/engine/shell.js`](../src/engine/shell.js) and handed down as one
object, `ctx`. Mechanics and themes never import a service; they use what they were given. Unit
tests do the same with fakes: a pretend speech engine, a storage in memory, a seeded random
generator.

## From a tap on the menu to the stars

1. The menu card calls `router.go('/lesson/<id>')`. The router is hash-based
   ([`src/engine/router.js`](../src/engine/router.js)): a hash survives the sub-path GitHub Pages
   serves the site from, works offline, and lets the device's back button leave a lesson. The home
   button of a lesson calls `router.back('/')`: a step back in history when the lesson was opened
   from the menu, so that the device's back button on the menu never lands in the lesson again;
   when the lesson was opened by its address, the menu takes its place in history instead.
2. The shell looks the lesson up in the catalogue, takes the level saved for the current language
   and calls `runLesson`.
3. [`src/kit/run-lesson.js`](../src/kit/run-lesson.js) builds the screen: a scene and a board. It
   asks the theme to draw the scene, puts the two round buttons over it, creates the session and
   hands everything to the mechanic.
4. The mechanic runs the session: stages, and questions inside each stage.
5. When the mechanic is done, the mistakes of the session become stars, the run is saved, the theme
   plays its ending and the stars appear with two buttons: again, or home.

One question, seen from all sides:

```
mechanic                 session                         theme           services
--------                 -------                         -----           --------
session.start()      ->  remember the stages
session.beginGroup() ->  a stage begins              ->  enter
session.ask()        ->  say the task                                ->  voice
                         wait for a tap
                         (8 s of silence: say it again)

      a wrong tap    ->  hint, taps locked 0.8 s     ->  wrong       ->  sfx, voice, progress
      the right tap  ->  name the answer             ->  correct,    ->  sfx, voice, progress
                                                         progress
{ mistakes }         <-  resolve

run() returns        ->  stars, save the run         ->  win         ->  progress, voice
                         stars and two buttons
```

The session is the only place that knows the rules of a question: what is said, how long the pause
after a mistake is, when the right answer starts to glow, what goes into the statistics. A new
mechanic gets all of it by calling `session.ask`. The rules themselves, and the reasons behind
them, are in the project's
[`kids-lesson-design` skill](../.claude/skills/kids-lesson-design/SKILL.md).

## Leaving in the middle

A child can tap home at any moment: in the middle of a phrase, an animation or a pause. Every
screen therefore owns a scope ([`src/engine/scope.js`](../src/engine/scope.js)). Timers, listeners,
running timelines and pending waits are registered with it, and closing the screen disposes of them
all at once.

This lets a lesson be written as plain `await` steps. When the screen closes, whatever was being
awaited rejects with `Aborted`; the error travels up to `runLesson`, which treats it as a normal
exit. Any other error shows a small "something broke" screen with a home button.

## Voice

The child cannot read, so the voice carries the game. The game brings its own: one MP3 for every
sentence it can say, in each language, in `src/assets/audio/<lang>/`. The device's speech
synthesiser is the spare.

How a phrase becomes sound ([`src/engine/voice.js`](../src/engine/voice.js)):

1. `say` gets a phrase as pieces (the fixed words and the changing one), joins them and cuts the
   text into sentences ([`src/engine/sentences.js`](../src/engine/sentences.js)).
2. Each sentence is looked up by `sentenceId`, a hash of its text, which is also the name of its
   file. Whole sentences are recorded, not words to be glued together, which is why a sentence may
   hold only one changing word.
3. When every sentence has a recording, all of them are loaded and then played one after another
   through Web Audio ([`src/engine/clip-player.js`](../src/engine/clip-player.js)), on the same
   audio context as the sound effects.
4. When one is missing, or the recordings cannot be loaded or started in time, the synthesiser says
   the whole phrase: two voices never meet inside one phrase.

The one promise `say` makes is that it always resolves. Speech engines on tablets sometimes go
silent without sending any event, so both ways have timers: recordings that are not ready within
2.5 seconds lose their turn, a clip that runs well over its length is given up on, a synthesised
phrase that has not started within 3 seconds is dropped, and every synthesised phrase has an upper
time limit that grows with its length.

Other things it handles:

- **Recordings that do not play.** A language with recordings counts as speaking. When its
  recordings fail to play, or a sentence turns out to have none on a device with no voice, the
  device's own voice answers for the language until a recording is heard again.
- **One voice at a time.** A synthesised phrase that was given up on is taken back from the engine,
  and whatever speaks next, or `stop`, first silences an engine that is still talking.
- **Missing voices.** For each language the device has a voice, has none, or cannot tell yet. That
  matters when the recordings are not in play: with no voice, the menu marks the flag and a lesson
  shows what the voice would have asked for next to the speaker button, so the lesson stays
  playable in silence.
- **The choice of the spare voice.** A voice stored on the device comes before one that speaks
  through a server, then a better voice before a compact one. It speaks at 0.85 of the normal rate.
- **English.** Between otherwise equal voices a British one comes before an American one.
- **The first touch.** Phones keep a page silent until it is touched; the first touch wakes both
  speech and sound effects.
- **Offline.** The recordings are cached with the rest of the app, and the cache serves the page
  from the first visit on, without a reload: a recording is fetched when its phrase comes up, and
  that must not need the network.

The list of every sentence the game can say is built from the same phrases, content sets and themes
the game uses ([`src/kit/voice-lines.js`](../src/kit/voice-lines.js)), and a test fails when a
sentence has no recording. The recordings are made on a developer's machine, ahead of time (see
[development.md](development.md#recorded-voice)); the game itself never calls a voice service.

Sound effects are synthesised by ZzFX and the Web Audio API, so there are no files for them.

## What to ask next

[`src/engine/picker.js`](../src/engine/picker.js) chooses the next item. Each item has a weight:

```
weight = base * (1 + 3 * errorRate) + min(2, misses in this session)
```

`base` is 1 unless the level says otherwise, and `errorRate` is the share of wrong first attempts
at this item in earlier sessions in this language. So what was hard comes back more often, every
item still comes up, and the same item is never asked twice in a row.

Wrong answers shown next to the right one can be picked "near": first the items the content set
lists as look-alikes of the answer (6 and 9), then its neighbours, then the rest.

## Progress

[`src/engine/progress.js`](../src/engine/progress.js) keeps stars, levels and answer history in
`localStorage`, separately for every language: knowing "six" in Ukrainian says nothing about
"šest". A session cannot be lost; one star is the floor. Two three-star sessions on a level open
the next one. Collections (the figures found) are the exception to the split by language: they are a
reward, not a record of what the child knows. The format is in
[kit-reference.md](kit-reference.md#saved-data).

The storage is read once, at start-up. When another tab of the app saves, or the installed app
next to a browser tab, the browser's `storage` event makes the shell call `progress.reload()`, and
the menu and the parent corner redraw. Without it a tab would open a lesson at an old level and
write its old copy over the newer one.

## Touch

The app is made for small hands and has no hover, no drag and no gesture.
[`src/engine/dom.js`](../src/engine/dom.js) provides the tap handling every button uses: the press
shows at once, the action runs on release, one button at a time, and a palm resting on the screen
does not block the other hand. The same file switches off what a child triggers by accident: pinch
and double-tap zoom, the long-press menu, text selection and image dragging.

The parent corner is behind a two-second hold on the gear: a child taps, an adult holds. Two things
keep that hold from being lost: the gear takes no part in scrolling (`touch-action: none`), so a
finger that drifts is not taken for a scroll, and the menu marks the flags in place when the device
finishes loading its voices instead of drawing itself again under the finger. The corner
([`src/app/parent-corner.js`](../src/app/parent-corner.js)) is built once and updated in place for
the same reason: a tap changes only what it is about, and the sheet does not jump to its top.

## Layout and motion

A lesson screen is a scene and a board: scene on top in portrait, on the left in landscape. Only
[`src/app/styles/stage.css`](../src/app/styles/stage.css) knows about orientation; everything inside
sizes itself from its own box with container units, so a theme draws one scene that fits a phone
and a tablet both ways up. Nothing to tap sits at the bottom edge, where the system's own gestures
live.

Motion is split in two. A chain of moments that must happen one after another and be cancelled as
one (the tile pops, the lock clicks, the chest opens) is a GSAP timeline, played through
[`src/kit/anim.js`](../src/kit/anim.js). Plain states (pressed, glowing, idle bobbing) are CSS.
Both animate only `transform` and `opacity`.

A mechanic whose board has no shape of its own (`connect`) can have the whole screen: in a theme that
is a `backdrop` the board is laid over the scene. A figure too large for the board is not shrunk but
shown a part at a time ([frames](kit-reference.md#frames)).

A screen can also have depth. The lean of the device, read by
[`src/engine/tilt.js`](../src/engine/tilt.js), and the moments when the camera looks aside are written
as two CSS properties on the layers with the class `depth`, which shift by them. Every theme builds
its scene from such layers ([`src/kit/ui/layer.js`](../src/kit/ui/layer.js)). It is decoration
only: without a sensor, with the parent's switch off or with less motion asked for, the lesson is the
same.

## Offline and updates

The build is a PWA: a service worker caches every file of the app on the first visit, and after
that the app starts and plays without a network. At play time it makes no network requests at all.

A new version is downloaded in the background, but applying it reloads the page, and a reload in
the middle of a lesson would throw the child out of the game. So
[`src/engine/pwa.js`](../src/engine/pwa.js) applies an update only while the menu is on screen.

## Privacy

The site and the repository are public, and the app is used by a child. It has no accounts, no
analytics and no third-party requests; fonts and icons are bundled. Progress never leaves the
device, and the readings of the motion sensor are neither stored nor sent. The page asks search engines not to index it.
