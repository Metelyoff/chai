// What `scripts/voice.mjs` asks of ffmpeg and ffprobe.
import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdtemp, rename, rm, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { promisify } from 'node:util'
import { gainDb } from './plan.mjs'

const run = promisify(execFile)

/** @type {Map<string, Promise<string>>} */
const found = new Map()

/** @param {'ffmpeg' | 'ffprobe'} name */
function tool(name) {
  const known = found.get(name) ?? locate(name)
  found.set(name, known)
  return known
}

/** @param {'ffmpeg' | 'ffprobe'} name */
async function locate(name) {
  for (const candidate of [name, `/opt/homebrew/bin/${name}`]) {
    if (candidate.startsWith('/') && !existsSync(candidate)) continue
    try {
      await run(candidate, ['-version'])
      return candidate
    } catch {
      // try the next place
    }
  }
  throw new Error(`${name} is not installed. Install it with: brew install ffmpeg`)
}

/** Fails at once, with what to do, when ffmpeg or ffprobe is missing. */
export const requireTools = () => Promise.all([tool('ffmpeg'), tool('ffprobe')])

/** @param {string[]} args */
const ffmpeg = async (args) => run(await tool('ffmpeg'), ['-hide_banner', '-nostdin', '-y', ...args])

/**
 * @param {string} file
 * @returns {Promise<{ codec: string, seconds: number }>}
 */
export async function probe(file) {
  const command = await tool('ffprobe')
  let data
  try {
    const { stdout } = await run(command, [
      '-v', 'error', '-show_entries', 'format=duration:stream=codec_type,codec_name', '-of', 'json', file,
    ])
    data = JSON.parse(stdout)
  } catch {
    throw new Error('not an audio file')
  }
  const stream = data.streams?.find((/** @type {{ codec_type: string }} */ s) => s.codec_type === 'audio')
  const seconds = Number(data.format?.duration)
  if (!stream || !Number.isFinite(seconds)) throw new Error('not an audio file')
  return { codec: stream.codec_name, seconds }
}

/** @param {string} from @param {string} to */
export async function toMp3(from, to) {
  await ffmpeg(['-i', from, '-vn', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '192k', to])
}

const TRIM_START = 'silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.02'

/**
 * A take made into a published clip: silence trimmed, the common loudness, short fades,
 * mono 44.1 kHz MP3 at 64 kbit/s. The target is replaced only when everything worked.
 * @param {string} take
 * @param {string} target
 * @returns {Promise<number>} length of the clip in ms
 */
export async function master(take, target) {
  const work = await mkdtemp(join(tmpdir(), 'chai-voice-'))
  // Beside the target, so the rename stays on one disk.
  const partial = join(dirname(target), `.partial-${process.pid}.mp3`)
  try {
    const trimmed = join(work, 'trimmed.wav')
    await ffmpeg([
      '-i', take, '-vn', '-ac', '1', '-ar', '44100',
      '-af', `${TRIM_START},areverse,${TRIM_START},areverse`,
      '-c:a', 'pcm_f32le', trimmed,
    ])
    const { stderr } = await ffmpeg(['-i', trimmed, '-af', 'volumedetect', '-f', 'null', '-'])
    const mean = Number(/mean_volume: (-?[\d.]+) dB/.exec(stderr)?.[1] ?? NaN)
    const max = Number(/max_volume: (-?[\d.]+) dB/.exec(stderr)?.[1] ?? NaN)
    if (!Number.isFinite(mean) || !Number.isFinite(max) || max < -60) throw new Error('the take is silent')

    // The fade out is a fade in of the reversed clip: no need to know its length.
    const filters = `volume=${gainDb({ mean, max }).toFixed(2)}dB,afade=t=in:d=0.008,areverse,afade=t=in:d=0.02,areverse`
    await ffmpeg([
      '-i', trimmed, '-af', filters, '-ac', '1', '-ar', '44100',
      '-c:a', 'libmp3lame', '-b:a', '64k',
      // Same take in, same bytes out: nothing changes in git when nothing changed.
      '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact',
      partial,
    ])
    if ((await stat(partial)).size === 0) throw new Error('ffmpeg wrote an empty file')
    const { seconds } = await probe(partial)
    await rename(partial, target)
    return Math.round(seconds * 1000)
  } finally {
    await rm(partial, { force: true })
    await rm(work, { recursive: true, force: true })
  }
}
