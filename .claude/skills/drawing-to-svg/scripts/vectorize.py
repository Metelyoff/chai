#!/usr/bin/env python3
# /// script
# requires-python = ">=3.10"
# dependencies = ["vtracer==1.0.0", "pillow==13.0.0", "numpy==2.5.5"]
# ///
"""Turn a photo or scan of a drawing into a small flat SVG, entirely on this machine.

    uv run .claude/skills/drawing-to-svg/scripts/vectorize.py photo.jpg -o cat.svg

What happens to the picture, in order: shrink it, even out the paper's lighting, cut the paper
away, crop to the drawing, trace it with VTracer, tidy the SVG (a viewBox, no fixed size).
Nothing is uploaded: the only network use is `uv` fetching the three pinned packages once.
"""

from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

import numpy as np
import vtracer
from PIL import Image, ImageFilter, ImageOps

PRESETS = {
    # Crayons, markers, paint: flat patches of a few colours.
    "drawing": dict(filter_speckle=10, color_precision=6, layer_difference=24, path_precision=1),
    # A scan or a digital picture with many flat colours.
    "poster": dict(filter_speckle=4, color_precision=8, layer_difference=16, path_precision=1),
    # Shaded or painted pictures where soft transitions matter.
    "photo": dict(filter_speckle=10, color_precision=8, layer_difference=48, corner_threshold=180, path_precision=1),
}

# Source and result side by side on a mid-grey, so white shapes and black lines both show.
PREVIEW = """<!doctype html><meta charset="utf-8"><title>SOURCE</title>
<body style="margin:0;padding:16px;background:#7a8b99;display:grid;grid-template-columns:1fr 1fr;gap:16px;align-items:center">
<img src="SOURCE" style="width:100%">
SVG</body>
"""


def load(path: Path, max_size: int) -> Image.Image:
    image = ImageOps.exif_transpose(Image.open(path)).convert("RGBA")  # phones store rotation in EXIF
    image.thumbnail((max_size, max_size), Image.LANCZOS)
    return image


def even_out_paper(rgb: np.ndarray) -> tuple[np.ndarray, bool]:
    """Divide by a smooth estimate of the paper's brightness, so the paper becomes plain white.

    The estimate is a quadratic surface fitted only to pixels that look like bare paper. A blur
    would be simpler, but it washes out any filled area larger than the blur: a painted sky, a
    coloured-in house.
    """
    height, width, _ = rgb.shape
    lum = rgb.mean(axis=2)
    grey = (rgb.max(axis=2) - rgb.min(axis=2)) < 45
    if grey.mean() < 0.05:
        return rgb, False

    ys, xs = np.mgrid[0:height, 0:width]
    x, y = (xs / width - 0.5).ravel(), (ys / height - 0.5).ravel()
    basis = np.stack([np.ones_like(x), x, y, x * x, x * y, y * y], axis=1)

    def fit(values: np.ndarray, mask: np.ndarray) -> np.ndarray:
        index = np.flatnonzero(mask.ravel())
        index = index[:: max(1, index.size // 40000)]
        coefficients, *_ = np.linalg.lstsq(basis[index], values.ravel()[index], rcond=None)
        return (basis @ coefficients).reshape(height, width)

    paper = grey & (lum > 0.5 * np.percentile(lum[grey], 95))
    for _ in range(2):  # refit on what the first guess says is paper; pencil lines drop out
        surface = np.maximum(fit(lum, paper), 1)
        paper = grey & (np.abs(lum / surface - 1) < 0.12)
        if paper.mean() < 0.05:
            return rgb, False

    flat = np.empty_like(rgb)
    for channel in range(3):
        flat[..., channel] = rgb[..., channel] / np.maximum(fit(rgb[..., channel], paper), 1) * 255
    return np.clip(flat, 0, 255), True


def grow(mask: np.ndarray) -> np.ndarray:
    grown = mask.copy()
    grown[1:, :] |= mask[:-1, :]
    grown[:-1, :] |= mask[1:, :]
    grown[:, 1:] |= mask[:, :-1]
    grown[:, :-1] |= mask[:, 1:]
    return grown


def find_paper(rgb: np.ndarray, tolerance: int) -> tuple[np.ndarray, np.ndarray]:
    """Split the pixels of the background colour into two masks: paper around the drawing
    (reachable from the edge of the picture) and paper enclosed by it (the inside of an
    uncoloured cat). The first is always cut away; the second is the caller's choice.
    """
    edge = np.concatenate([rgb[0], rgb[-1], rgb[:, 0], rgb[:, -1]])
    background = np.median(edge, axis=0)
    like_paper = np.abs(rgb - background).max(axis=2) <= tolerance

    reached = np.zeros_like(like_paper)
    reached[0], reached[-1], reached[:, 0], reached[:, -1] = like_paper[0], like_paper[-1], like_paper[:, 0], like_paper[:, -1]
    while True:
        wider = grow(reached) & like_paper
        if np.array_equal(wider, reached):
            break
        reached = wider
    around = grow(reached)  # one pixel into the drawing: removes the pale rim where ink meets paper
    return around, like_paper & ~around


def prepare(image: Image.Image, args: argparse.Namespace) -> tuple[Image.Image, list[str]]:
    notes = []
    pixels = np.asarray(image, dtype=np.float32)
    rgb, alpha = pixels[..., :3], pixels[..., 3]
    already_cut_out = (alpha < 128).mean() > 0.01

    if already_cut_out:
        notes.append("kept its own transparency")
        visible = alpha >= 128
    else:
        if not args.no_flatten:
            rgb, evened = even_out_paper(rgb)
            notes.append("paper evened" if evened else "no plain paper found, lighting left as is")
        if args.smooth:
            smoothed = Image.fromarray(rgb.astype(np.uint8)).filter(ImageFilter.MedianFilter(args.smooth))
            rgb = np.asarray(smoothed, dtype=np.float32)
        if args.keep_background:
            visible = np.ones(alpha.shape, dtype=bool)
        else:
            around, enclosed = find_paper(rgb, args.bg_tolerance)
            if args.holes:
                visible = ~(around | enclosed)
                notes.append("paper removed, enclosed paper too")
            else:
                visible = ~around
                rgb = np.where(enclosed[..., None], 255.0, rgb)  # one clean white instead of several off-whites
                notes.append("paper removed")

    if not visible.any():
        raise SystemExit("Nothing but background found. Lower --bg-tolerance or pass --keep-background.")

    rows, columns = np.flatnonzero(visible.any(axis=1)), np.flatnonzero(visible.any(axis=0))
    pad = round(max(visible.shape) * 0.02)
    top, bottom = max(rows[0] - pad, 0), min(rows[-1] + pad + 1, visible.shape[0])
    left, right = max(columns[0] - pad, 0), min(columns[-1] + pad + 1, visible.shape[1])

    out = np.dstack([rgb, np.where(visible, 255, 0)]).astype(np.uint8)[top:bottom, left:right]
    return Image.fromarray(out, "RGBA"), notes


def trace(image: Image.Image, args: argparse.Namespace) -> str:
    if args.preset == "lineart":
        config = vtracer.Config.bw()
        config.path_precision = 1
        config.simplify = args.simplify or None
    else:
        config = vtracer.Config(**PRESETS[args.preset], max_colors=args.colors, simplify=args.simplify or None)
    if args.speckle is not None:
        config.filter_speckle = args.speckle
    if args.palette:
        config.palette = args.palette
    svg = vtracer.convert_pixels(image.tobytes(), image.width, image.height, config)

    # For the game: no prolog, and a viewBox instead of a fixed size so CSS decides how big it is.
    svg = re.sub(r"<\?xml[^>]*\?>\s*|<!--.*?-->\s*", "", svg, flags=re.S)
    svg = re.sub(
        r"<svg[^>]*>",
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {image.width} {image.height}">',
        svg,
        count=1,
    )
    return svg.strip() + "\n"


def colour_list(text: str) -> list[str]:
    colours = [part.strip() for part in text.split(",") if part.strip()]
    for colour in colours:
        if not re.fullmatch(r"#[0-9a-fA-F]{6}", colour):
            raise argparse.ArgumentTypeError(f"{colour!r} is not a colour like #ffcc00")
    return colours


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("inputs", nargs="+", type=Path, help="photos or scans: jpg, png or webp")
    parser.add_argument("-o", "--out", type=Path, help="an .svg file for one input, a folder for several (default: next to the input)")
    parser.add_argument("--preset", choices=[*PRESETS, "lineart"], default="drawing", help="drawing: crayons and markers (default); lineart: one-colour pen or pencil; poster: flat digital art; photo: shaded painting")
    parser.add_argument("--colors", type=int, default=12, help="the most colours to keep (default 12); fewer means fewer, bigger shapes")
    parser.add_argument("--palette", type=colour_list, help="snap every colour to the nearest of these, e.g. '#ffcc00,#2b8a3e,#1c1c1c'")
    parser.add_argument("--simplify", type=float, default=1.0, help="how far, in pixels, an outline may move to need fewer points (default 1; 0 keeps every wobble, 3+ starts to deform)")
    parser.add_argument("--holes", action="store_true", help="also cut out paper enclosed by the drawing, instead of keeping it as white shapes")
    parser.add_argument("--speckle", type=int, help="drop specks smaller than this many pixels (default depends on the preset)")
    parser.add_argument("--max-size", type=int, default=1024, help="shrink the longer side to this before tracing (default 1024)")
    parser.add_argument("--smooth", type=int, default=3, choices=[0, 3, 5, 7], help="median filter against paper grain and JPEG noise; 0 turns it off (default 3)")
    parser.add_argument("--bg-tolerance", type=int, default=38, help="how far from the paper's colour still counts as paper, 0-255 (default 38)")
    parser.add_argument("--keep-background", action="store_true", help="trace the paper too")
    parser.add_argument("--preview", action="store_true", help="also write <name>.preview.html: the source and the SVG side by side, for a screenshot")
    parser.add_argument("--no-flatten", action="store_true", help="do not even out the lighting (clean scans, digital pictures)")
    args = parser.parse_args()

    if len(args.inputs) > 1 and args.out and args.out.suffix.lower() == ".svg":
        parser.error("several inputs need a folder for --out, not one .svg file")

    for source in args.inputs:
        if args.out is None:
            target = source.with_suffix(".svg")
        elif args.out.suffix.lower() == ".svg":
            target = args.out
        else:
            target = args.out / f"{source.stem}.svg"
        target.parent.mkdir(parents=True, exist_ok=True)

        image, notes = prepare(load(source, args.max_size), args)
        svg = trace(image, args)
        target.write_text(svg, encoding="utf-8")

        colours = sorted(set(re.findall(r'fill="(#[0-9A-Fa-f]{6})"', svg)))
        print(
            f"{target}  {image.width}x{image.height}  {svg.count('<path')} paths  "
            f"{len(colours)} colours  {len(svg.encode()) / 1024:.1f} kB  ({', '.join(notes) or 'traced as is'})"
        )
        print("  " + " ".join(colours))
        if args.preview:
            page = target.with_suffix(".preview.html")
            page.write_text(PREVIEW.replace("SOURCE", source.resolve().as_uri()).replace("SVG", svg), encoding="utf-8")
            print(f"  preview: {page}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
