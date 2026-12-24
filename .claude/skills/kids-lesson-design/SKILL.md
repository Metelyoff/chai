---
name: kids-lesson-design
description: Rules for designing and reviewing the game lessons of this app, made for a five-year-old who cannot read and plays by touch on a tablet or phone. Use it before inventing, building, changing or reviewing anything the child sees or hears - a lesson, a mechanic, a theme, a level, a hint, a spoken phrase, a reward, the menu - and whenever deciding difficulty, pacing, wording or what happens after a mistake, even if the request only says "add a lesson" or "make it more fun".
---

# Designing lessons for a five-year-old

The player is five, cannot read, has small imprecise fingers, plays alone for a few minutes, and
decides in seconds whether the game is fun. He knows the numbers 1-10 and sometimes mixes up
6/9, 2/5, 1/7 and 3/8. The games run in Ukrainian, English and Czech.

Every rule below exists because breaking it either locks the child out of the game or teaches
him less. When a rule does not fit a new idea, keep the reason and find another way to meet it.

## The child must always be able to go on

- **Voice and pictures carry everything.** No text is needed to play. Text may appear for parents.
- **The task can always be heard again.** A speaker button repeats it, and it repeats by itself
  after 8 seconds of silence (a few times, then it waits). Speech is gone the moment it ends, so
  without a replay a child who looked away is stuck.
- **No timers, no lives, no losing.** Every session ends in a win. Time pressure makes a
  five-year-old guess, and guessing is the opposite of what we want to practise.
- **If the device has no voice for the language, show the target on screen** next to the speaker
  button. A silent "find seven" lesson is unplayable.
- **Home is one plain tap, top left.** Only the parent corner needs a two-second hold. A child
  who cannot leave a game learns to avoid it.

## Touch

- Buttons are at least 64 px, never under 56 px on the smallest phone, and grow with the screen.
- Tap only. No dragging, double tap, long press or pinch in a lesson: those need motor control
  he does not have yet. One exception: a single big, forgiving drag where the mechanic is built on
  it (a wheel, a lever). A plain tap must do the same thing, so nothing depends on that control;
  the drag goes the way the finger goes, and one gesture gives one answer, so a long pull cannot
  solve two tasks.
- Show the press at once, act on release, accept a release a little outside the button
  (`onTap` in `src/engine/dom.js` does all three).
- A hand resting on the screen must not block the game; two hands mashing must do one thing.
- Nothing interactive near the bottom edge (system gestures live there) or under the notch.
- After a mistake, ignore taps for about 0.8 s. Otherwise he solves by tapping everything.

## What happens after an answer

Right answer: a bright sound, the tile reacts, the voice confirms what he found by name ("Так,
сім!"), and the scene moves one step toward its goal. Naming the item again ties the symbol to
the word. While he counts a row in order only the name is said ("один, два, три"): a "yes" before
every number would break the rhythm of counting.

Wrong answer: never a buzzer, never "no". The hint ladder, one step per mistake:

1. The tile wobbles, a soft low sound, and the voice says what he tapped and what to look for:
   "Це шість. А шукаємо дев'ять." This turns the mistake into the lesson he needs: he just heard the
   name of the look-alike he chose.
2. On the second mistake the right answer starts to glow. He still has to tap it himself.

A hint does one thing and aims at the cause of that mistake. In a counting task the cause is the
count, not the numeral, so the first hint is "count again", and the second is the game counting
the objects aloud one by one - not the answer's name.

After an answer that needed the glow, ask the same item again soon (the picker does this: missed
items come back more often, and never twice in a row).

A mistake may also cost one step back, when the story is built on it (a gear that slips), within
three limits: one step at a time, once per task, and never from the first step. After that the
ladder goes on one rung sooner: the step he makes again and the task he missed both glow at the
next mistake. Without the limits a child who is guessing slides further back with every tap,
which is losing under another name; with them the worst case is a short detour and the run still
ends in a win. The voice says what happened and what is due now ("Це п'ять. Крок назад. Тепер
два."), and the step made a second time stays out of the statistics: it was counted once already.

Only the first attempt at each question goes into the statistics, with the pair "asked X, tapped
Y". That table is what tells a parent which numbers are really confused.

## Difficulty and sequencing

- **One new thing per task.** Change the number before you change the objects or the layout;
  change one of them at a time (variation theory, Marton 2015). A level that adds shuffled
  buttons must not also add new numbers.
- **Start a session with what he already knows**, so the first two answers succeed; then mix.
  Aim for most first attempts being right. If a level gets under about 80%, it is too hard:
  add support instead of repeating the failure (Rosenshine 2012).
- **Put the look-alikes side by side on purpose**, once the single items are solid. Telling 6
  from 9 is learned by seeing them together, not apart (Kornell & Bjork 2008).
- **Concrete, then picture, then symbol.** Counting starts with objects he taps, then a quantity
  he sees, then the numeral, with the voice stating the link at each step (Bruner 1966). After a
  mistake at the numeral, go back one step.
- **Fade the help from the end.** First the game counts everything, then he supplies the last
  number, then he counts alone (worked-example fading).
- **Recognition first, production later.** Choosing from tiles is the easy form; "tap out seven
  bananas" is the harder one and belongs to a later level.
- A lesson has a few levels. The next one opens after two three-star runs; a parent can set it
  by hand. Progress is separate for every language.
- A session is 2-3 minutes: about nine to fifteen answers. Short sessions on several days beat
  one long one (Cepeda et al. 2006).

## Stars

Three stars for at most one mistake, two for at most four, otherwise one. There is always at
least one.

This is a known compromise. The research this skill draws on says practice should not be graded
and that the number of hints used is evidence, not a score. The stars stay because they give a
five-year-old a visible goal and decide when the next level opens. Keep them gentle: never show
a count of mistakes, never take a star away, never compare runs.

## Words

- Each phrase exists in `uk`, `en` and `cs` (`src/strings.js`, or the theme's own `phrases`).
- A phrase must work with any number in its dictionary form. Say "Знайди число сім" / "Najdi
  číslo sedm" / "Find number seven"; never "сім бананів", which needs a different ending for
  2-4 and for 5+ in Ukrainian and Czech.
- Short, concrete, one instruction per phrase. Praise is brief and about the act ("Чудово!").
- No gendered forms for the child ("ти знайшов" - no; "Знайдено!" or "Чудово!" - yes).
- One changing word per sentence. The game speaks with recordings made one sentence at a time,
  so "Це шість. А шукаємо дев'ять." is two recordings, while "Це шість, а шукаємо дев'ять" would
  need one for every pair of numbers. Two things to name means two sentences.
- Every spoken phrase in `src/strings.js` has a tone in `SPOKEN`: `task`, `count`, `found`, `hint`,
  `cheer` or `invite` (a theme's phrases get theirs from their role). The narrator reads a hint
  gently and a cheer gladly, so pick the tone by what he should feel at that moment.
- A sentence with no recording is said by the device's synthesiser, in another and poorer voice.
  A new or reworded sentence is not done until it is recorded in all three languages and the
  user has listened to it (the `new-lesson` skill has the steps).

## Looks and motion

- One world per theme, drawn flat and bright, with the app's own characters. Never copy a
  character or a recognisable element from an existing cartoon or game.
- The scene shows progress toward a goal he can see (a chest opening, a rocket fuelling).
- Decoration stays calm and away from the buttons. Motion that answers his tap is welcome;
  motion that merely loops competes with the task for his attention (Mayer 2009).
- Animate only `transform` and `opacity`. Old tablets are the target device.
- Colour is a signal, never the only one: the glow hint also grows, a done tile also changes shape.

## Inventing a new lesson

1. Name the one skill it trains and how you would see that he has it.
2. Pick the mechanic (what he does), the theme (the story) and the content (what is taught).
   If no mechanic fits, that is a new mechanic, not a hack inside a lesson.
3. Write level 1 so he succeeds at once, and say what single thing each next level adds.
4. Write the phrases in three languages and read them with "one", "two" and "five" in place of
   the number.
5. Decide the hint for the most likely mistake before building anything.
6. Play it in the showcase (`#/dev`) on a phone-sized screen, portrait and landscape, with the
   sound off, then with the wrong answers on purpose.

## Before calling a lesson done

- Can it be finished without reading, without sound, and with one finger?
- What does he hear after the first mistake, and after the second?
- Is anything interactive smaller than 64 px or near the bottom edge?
- Does leaving mid-lesson stop every sound and timer?
- Do all three languages have every phrase, and does each read naturally?
