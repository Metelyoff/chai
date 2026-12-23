# Recorded phrases

The game's own voice. There is one MP3 per spoken sentence, at `<lang>/<id>.mp3`, where `<lang>` is
`uk`, `en` or `cs` and `<id>` is `sentenceId(sentence)`, a hash of the sentence text
([`src/engine/sentences.js`](../../engine/sentences.js)). Each language folder also has
`lines.json`, the record of every clip: its text, tone, length in milliseconds and `source`, which
is `manual` or `elevenlabs` (then also the voice, the model, the words the narrator was given, the
take it was made from and a fingerprint of the file).

The clips are made with `npm run voice`; see
[the development page](../../../docs/development.md#recorded-voice). `npm run voice -- --todo` lists
what is missing and the id of each sentence.

A recording of your own can be put here by hand as `<lang>/<id>.mp3`, also over a generated clip.
`npm run voice -- --ingest` sees that the file is not one it made, writes it into `lines.json` as
`manual`, and no generated take replaces it after that. A clip put by hand is used as it is: nothing
trims it or evens its loudness. To go back to a generated take, delete the file and run `--ingest`.
When a sentence changes or leaves the game, a full `--ingest` moves its clip out of here, to
`voice-work/removed/`, manual or not.

A phrase is played from recordings only when every sentence of it has a clip; otherwise the device's
synthesiser says the whole phrase, so the voice never changes in the middle of it.

Recordings are picked up at build time and cached for offline use. The site is public: use only
voices you have the right to publish (your own, or a licensed or openly licensed TTS; not macOS
`say`).
