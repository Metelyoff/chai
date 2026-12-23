# Recorded phrases

By default the app speaks with the device's own voice. A recording placed here replaces it.

Put files at `<lang>/<key>.m4a`, where `<lang>` is `uk`, `en` or `cs`:

| Key | What it says |
|---|---|
| `numbers-0` … `numbers-10` | the name of a number: «нуль», «один», … |
| `find-0` | «Знайди число » (the number follows as its own clip) |
| `wrongHint-0`, `wrongHint-1` | «Це », «. Шукай » |
| `praise-0`, `praise.1-0`, `praise.2-0`, `praise.3-0` | the praise phrases, in the order of `src/strings.js` |
| `win-0`, `levelUp-0` | the end of a session |
| `<theme>-intro-0`, `<theme>-groupDone-0`, `<theme>-win-0` | a theme's own phrases, e.g. `pirate-intro-0` |

A phrase is played from recordings only when every spoken piece of it has a clip; otherwise the
whole phrase is synthesised, so a half-recorded phrase never switches voices mid-sentence.

Recordings are picked up at build time and cached for offline use. The site is public: use only
voices you have the right to publish (your own, or an openly licensed TTS — not macOS `say`).
