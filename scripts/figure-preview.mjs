// Draws figures and says what is wrong with them.
//
//   npm run figure                      every figure of the kit
//   npm run figure -- fox owl           these ones
//   npm run figure -- --trace fox       a first outline for a new figure, from the picture of that name
//   npm run figure -- --trace fox --points 12
//
// Pictures go to .figures/ (not in the repository):
//   <id>.png        the picture with a grid | the points and lines over it | the lines alone
//   <id>-lines.png  the lines alone: what a child sees before the picture comes
//   trace-<icon>.png  the picture of an icon with the grid and the outline that was found
import { mkdir, writeFile } from 'node:fs/promises'
import { createServer } from 'vite'
import { at, fail, root } from './lib.mjs'

const OUT = at('.figures')
/** The side of the bitmap an outline is traced on, in px. */
const TRACE = 500

/** @param {string[]} argv */
function parse(argv) {
  /** @type {{ ids: string[], trace?: string, points: number }} */
  const args = { ids: [], points: 12 }
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--trace') args.trace = argv[++i]
    else if (argv[i] === '--points') args.points = Number(argv[++i])
    else if (argv[i].startsWith('--')) fail(`Unknown option ${argv[i]}. See the top of scripts/figure-preview.mjs.`)
    else args.ids.push(argv[i])
  }
  return args
}

/** The kit's own modules; the figures import their pictures through Vite. */
async function loadKit() {
  const server = await createServer({
    root,
    appType: 'custom',
    logLevel: 'silent',
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  })
  try {
    const [catalogue, picture, cut] = await Promise.all([
      server.ssrLoadModule('/src/kit/figures.js'),
      server.ssrLoadModule('/src/kit/figure-picture.js'),
      server.ssrLoadModule('/src/kit/flow/frames.js'),
    ])
    return { ...catalogue, ...picture, ...cut }
  } finally {
    await server.close()
  }
}

/** The markup of an icon of the set the game is drawn with. @param {string} name */
async function iconMarkup(name) {
  const { readFile } = await import('node:fs/promises')
  const set = JSON.parse(await readFile(at('node_modules/@iconify-json/fluent-emoji-flat/icons.json'), 'utf8'))
  const icon = set.icons[name]
  if (!icon) {
    const near = Object.keys(set.icons).filter((key) => key.includes(name.split('-')[0]))
    fail(`No picture "${name}" in fluent-emoji-flat.${near.length ? ` Close names: ${near.slice(0, 12).join(', ')}` : ''}`)
  }
  const size = icon.width ?? set.width ?? 32
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}">${icon.body}</svg>`
}

/**
 * The outline of a picture: the edge of its largest solid part, as points on the 100 × 100 field,
 * clockwise from the leftmost one. Runs in the page.
 * @param {{ svg: string, size: number }} input
 * @returns {Promise<[number, number][]>}
 */
async function outlineInPage({ svg, size }) {
  const image = new Image()
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const context = /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d'))
  context.drawImage(image, 0, 0, size, size)
  const alpha = context.getImageData(0, 0, size, size).data
  const solid = (/** @type {number} */ x, /** @type {number} */ y) =>
    x >= 0 && y >= 0 && x < size && y < size && alpha[(y * size + x) * 4 + 3] > 100

  // The largest connected part: a sparkle beside the animal is not the animal.
  const part = new Int32Array(size * size)
  let best = 0
  let bestSize = 0
  let parts = 0
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!solid(x, y) || part[y * size + x]) continue
      parts += 1
      let count = 0
      const stack = [[x, y]]
      part[y * size + x] = parts
      while (stack.length) {
        const [px, py] = /** @type {[number, number]} */ (stack.pop())
        count += 1
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const [nx, ny] = [px + dx, py + dy]
          if (solid(nx, ny) && !part[ny * size + nx]) {
            part[ny * size + nx] = parts
            stack.push([nx, ny])
          }
        }
      }
      if (count > bestSize) [best, bestSize] = [parts, count]
    }
  }
  const inside = (/** @type {number} */ x, /** @type {number} */ y) =>
    x >= 0 && y >= 0 && x < size && y < size && part[y * size + x] === best

  // Walk round the edge (Moore neighbours), starting from the leftmost pixel of the top row it has.
  let start = /** @type {[number, number] | undefined} */ (undefined)
  for (let y = 0; y < size && !start; y++) for (let x = 0; x < size && !start; x++) if (inside(x, y)) start = [x, y]
  if (!start) return []
  const ring = [[-1, 0], [-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1]]
  /** @type {[number, number][]} */
  const edge = []
  let [x, y] = start
  let from = 0
  for (let guard = 0; guard < size * size; guard++) {
    edge.push([x, y])
    let moved = false
    for (let turn = 0; turn < 8; turn++) {
      const direction = (from + turn) % 8
      const [nx, ny] = [x + ring[direction][0], y + ring[direction][1]]
      if (inside(nx, ny)) {
        ;[x, y] = [nx, ny]
        // Next time start looking just past the neighbour we came from.
        from = (direction + 5) % 8
        moved = true
        break
      }
    }
    if (!moved || (x === start[0] && y === start[1])) break
  }
  return edge.map(([px, py]) => [((px + 0.5) * 100) / size, ((py + 0.5) * 100) / size])
}

/**
 * Keep the `count` corners that matter most: the point whose removal changes the shape least goes
 * first (Visvalingam), and no two kept points end up closer than `apart`.
 * @param {[number, number][]} ring a closed outline
 * @param {number} count
 * @param {number} apart
 */
function simplify(ring, count, apart) {
  // Thin the pixel walk first: a few hundred points are plenty.
  const step = Math.max(1, Math.floor(ring.length / 360))
  let points = ring.filter((_, index) => index % step === 0)
  const area = (/** @type {number[]} */ a, /** @type {number[]} */ b, /** @type {number[]} */ c) =>
    Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2
  const gap = (/** @type {number[]} */ a, /** @type {number[]} */ b) => Math.hypot(a[0] - b[0], a[1] - b[1])
  const neighbours = (/** @type {number} */ i) => [points[(i - 1 + points.length) % points.length], points[(i + 1) % points.length]]

  while (points.length > count) {
    let least = Infinity
    let drop = 0
    points.forEach((point, index) => {
      const [before, after] = neighbours(index)
      // A point crowding its neighbour goes before any other.
      const crowded = Math.min(gap(point, before), gap(point, after)) < apart
      const cost = area(before, point, after) - (crowded ? 1e6 : 0)
      if (cost < least) [least, drop] = [cost, index]
    })
    points = points.filter((_, index) => index !== drop)
  }
  // Clockwise on screen (y grows down), starting from the leftmost point.
  const turn = points.reduce((sum, point, index) => {
    const next = points[(index + 1) % points.length]
    return sum + (next[0] - point[0]) * (next[1] + point[1])
  }, 0)
  if (turn > 0) points.reverse()
  const first = points.reduce((bestIndex, point, index) => (point[0] < points[bestIndex][0] ? index : bestIndex), 0)
  return [...points.slice(first), ...points.slice(0, first)].map(
    ([px, py]) => /** @type {[number, number]} */ ([Math.round(px * 2) / 2, Math.round(py * 2) / 2]),
  )
}

/** @param {string[]} panels SVG markup, side by side */
const sheet = (panels) =>
  `<body style="margin:0;display:flex;gap:8px;background:#fff">${panels
    .map((panel) => `<div style="width:560px;height:560px">${panel.replace('<svg ', '<svg width="560" height="560" ')}</div>`)
    .join('')}</body>`

const args = parse(process.argv.slice(2))
const kit = await loadKit()
const { chromium } = await import('@playwright/test')
await mkdir(OUT, { recursive: true })
const browser = await chromium.launch()
const page = await browser.newPage({ deviceScaleFactor: 1 })

/** @param {string} file @param {string[]} panels */
async function shoot(file, panels) {
  await page.setViewportSize({ width: panels.length * 560 + (panels.length - 1) * 8, height: 560 })
  await page.setContent(sheet(panels))
  await writeFile(`${OUT}/${file}`, await page.screenshot())
  return `.figures/${file}`
}

/** @param {import('../src/kit/types.js').Figure} figure */
function report(figure) {
  const problems = kit.checkFigure(figure)
  console.log(`\n${figure.id}: ${figure.points.length} points, ${figure.closed ? 'closed' : 'open'}`)
  for (const box of kit.SMALLEST.boxes) {
    const runs = kit.frames(figure.points, [box], kit.SMALLEST.star)
    const text = runs
      .map((/** @type {number[]} */ run) => (run.length === 1 ? `${run[0] + 1}` : `${run[0] + 1}–${run[run.length - 1] + 1}`))
      .join(' | ')
    console.log(`  frames on a board of ${box.width} × ${box.height}: ${text}`)
  }
  for (const problem of problems) console.log(`  ✗ ${problem}`)
  if (problems.length === 0) console.log('  ✓ nothing wrong')
  return problems.length
}

let wrong = 0
try {
  if (args.trace) {
    if (!Number.isInteger(args.points) || args.points < 4) fail('--points takes a whole number, 4 or more.')
    const art = await iconMarkup(args.trace)
    const edge = await page.evaluate(outlineInPage, { svg: art, size: TRACE })
    if (edge.length < 8) fail(`Found no outline in "${args.trace}".`)
    const points = simplify(edge, args.points, kit.MIN_GAP + 2)
    const figure = {
      id: args.trace,
      group: 'new',
      names: { uk: 'Назва!', en: 'A name!', cs: 'Název!' },
      points,
      closed: true,
      art,
    }
    const file = await shoot(`trace-${args.trace}.png`, [
      kit.figurePicture({ ...figure, points: [] }, { lines: false, numbers: false, grid: true }).replace('opacity="1"', 'opacity="1"'),
      kit.figurePicture(figure, { grid: true }),
      kit.figurePicture(figure, { art: false, numbers: false }),
    ])
    console.log(`\nA first outline of "${args.trace}", ${points.length} points, clockwise from the left:\n`)
    console.log(`  points: [\n${points.map(([x, y]) => `    [${x}, ${y}],`).join('\n')}\n  ],`)
    wrong = report(figure)
    console.log(`\n  picture: ${file}`)
    console.log('  It is a start, not a figure: move, add or drop points until the lines alone read as the animal.')
  } else {
    const wanted = args.ids.length ? args.ids : [...kit.figures.keys()]
    for (const id of wanted) {
      const figure = kit.figures.get(id)
      if (!figure) fail(`No figure "${id}" in src/kit/figures/.`)
      wrong += report(figure)
      const file = await shoot(`${id}.png`, [
        kit.figurePicture({ ...figure, points: [] }, { lines: false, numbers: false, grid: true }),
        kit.figurePicture(figure, { grid: true }),
        kit.figurePicture(figure, { art: false, numbers: false }),
      ])
      await shoot(`${id}-lines.png`, [kit.figurePicture(figure, { art: false, numbers: false })])
      console.log(`  pictures: ${file}, .figures/${id}-lines.png`)
    }
  }
} finally {
  await browser.close()
}
process.exit(wrong > 0 ? 1 : 0)
