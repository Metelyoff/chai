---
name: drawing-to-svg
description: Turns a photo or scan of a drawing on paper (usually the child's own) into a small flat SVG the game can use as a character, an object or scenery, entirely on this machine with VTracer - nothing is uploaded. Use it whenever the user gives a picture of a drawing, asks to put the child's drawing into a lesson or a theme, or wants any raster image (PNG, JPG, WebP) traced, vectorised, converted to SVG, cut out of its background, recoloured to a theme's palette or reduced to fewer colours, even if they only say "make this a sprite" or "use his drawing for the monkey".
---

# A drawing on paper → art for the game

The child draws something, a parent photographs it, and it becomes a character or a piece of
scenery in a theme. The whole conversion runs locally: `scripts/vectorize.py` evens out the
paper's lighting, cuts the paper away, crops to the drawing and traces it with
[VTracer](https://github.com/visioncortex/vtracer) (free, MIT).

## Why local, and what must not leak

The repository and the site are public, and the project's privacy rule is "no child's name or
photo". A photo of a drawing can carry both: a name written in a corner, a hand or a face at the
edge of the frame, and the phone's location in the file's metadata. So:

- **Never send the picture to an online vectoriser or any other service**, even when the local
  result is disappointing. Tune the flags below, or ask the user for a better photo.
- **The source photo never enters the repository.** Work in `.drawings/` at the project root (it
  is in `.gitignore`) or outside the project. Only the finished SVG is committed, and an SVG made
  here contains shapes and colours only - no metadata.
- **Look at the photo before tracing it.** If there is writing, a name, a face, or anything
  besides the drawing, crop it out first or ask the user. A traced name is still a name.

## Steps

1. **Put the picture in `.drawings/` and look at it** with the Read tool. Decide what it is
   (crayons or markers, one-colour pen or pencil, paint) and which part is wanted.

2. **Trace it.** `uv` is the only requirement; the first run downloads three pinned packages.

   ```bash
   uv run .claude/skills/drawing-to-svg/scripts/vectorize.py .drawings/cat.jpg -o .drawings/cat.svg --preview
   ```

   It prints the size, the number of paths, the colours used and the weight. Several inputs with
   a folder for `-o` are traced in one go.

3. **Look at the result - never judge a trace by its numbers.** `--preview` wrote
   `.drawings/cat.preview.html` with the photo and the SVG side by side on grey:

   ```bash
   npx playwright screenshot --viewport-size=1400,720 "file://$PWD/.drawings/cat.preview.html" .drawings/cat.preview.png
   ```

   Read the PNG. Ask: is it still recognisably *his* drawing? Is any paper left, or any part of
   the drawing gone? Are there specks or a pale rim?

4. **Fix what you saw** by running again with different flags (table below), not by hand-editing
   path data. Two or three rounds are normal.

5. **Show the user the preview** and let them choose before anything goes into the game. It is
   their child's drawing; whether the wobbly line stays wobbly is their call.

6. **Put it in the theme** - see "Into the game".

## What you see → what to change

| In the preview | Change |
|---|---|
| Patches of paper are still there | raise `--bg-tolerance` (default 38) in steps of 10 |
| Pale parts of the drawing vanished with the paper | lower `--bg-tolerance`; a very pale yellow on white may need `--keep-background` and deleting the paper's `<path>` by hand |
| White shapes inside the drawing that should be see-through | `--holes` |
| Too many small shapes, a heavy file | fewer `--colors` (default 12), larger `--speckle`, `--simplify 2` |
| Shapes merged that should differ (the white of an eye became blue) | more `--colors` |
| Colours do not fit the theme | `--palette '#hex,#hex,…'` with the theme's own colours: every shape snaps to the nearest |
| A one-colour pen or pencil drawing | `--preset lineart` gives a single black shape with nothing inside the outlines; the default keeps the inside white and solid |
| A scan or a digital picture, not a photo | `--no-flatten`; `--preset poster` for flat digital art |
| Outlines look melted | `--simplify 0.5`, or `0` to keep every wobble |
| The picture already has a transparent background | nothing: its own transparency is kept |

`--help` lists every flag. Recolouring one shape afterwards is a text edit: each `<path>` has a
plain `fill="#rrggbb"`, and the script prints the colours it used.

## Into the game

- The SVG goes into the theme's `scene.js` as a string, like the theme's other own drawings, and
  is placed with `icon(svg, className)`. Add `aria-hidden="true"` to the `<svg>` tag. CSS sizes
  it: the file has a `viewBox` and no fixed width or height on purpose.
- Keep it light, because it is bundled and cached for offline play. A character is usually under
  10 kB and a few dozen paths; if it is far beyond that, trace again with fewer colours rather
  than accepting it.
- The traced SVG is flat fills only. Keep it that way: no filters, no gradients, and animate the
  element's `transform` and `opacity`, never the paths.
- It sits next to Fluent Emoji icons. A `--palette` taken from the theme and a similar visual
  weight make the drawing belong; do not "correct" the drawing itself to match.
- Then the usual checks for a theme change from the `new-lesson` skill: play it in `#/dev` with
  every mechanic, both orientations.

## When the script cannot help

- A dark or coloured table around the sheet: crop to the paper first.
- A hard shadow across the page (a hand, the phone): ask for another photo in even daylight.
  Soft uneven light is handled; a shadow edge is traced as a shape.
- HEIC from an iPhone is not read: `sips -s format jpeg in.heic --out out.jpg` converts it on
  macOS.
