// Creates a theme: a world a lesson can be played in. It starts as a plain but complete theme
// (a hero, marks for progress, all four animations), so it runs at once in the showcase
// with every mechanic and every content set. Then you draw the real world over it.
//
//   npm run new:theme -- dinosaurs
import { mkdir, writeFile } from 'node:fs/promises'
import { at, catalogue, fail, isId, parseArgs, render } from './lib.mjs'

const { id } = parseArgs(process.argv.slice(2))
const have = catalogue()

if (!id) fail(`Usage: npm run new:theme -- <id>\n\n  themes so far: ${have.themes.join(', ')}`)
if (!isId(id)) fail(`"${id}" is not a valid id: use lowercase words joined by hyphens, like deep-sea.`)
if (have.themes.includes(id)) fail(`Theme "${id}" already exists: src/kit/themes/${id}/`)

const dir = `src/kit/themes/${id}`
await mkdir(at(dir), { recursive: true })
for (const file of ['theme.js', 'scene.js', 'theme.css']) {
  await writeFile(at(`${dir}/${file}`), await render(`theme/${file}.tpl`, { ID: id }))
}

console.log(`
  Created ${dir}/ (theme.js, scene.js, theme.css)

  It already works: npm run dev, open #/dev and play any row with theme "${id}".

  Next:
    1. scene.js and theme.css: draw the world and the menu picture.
    2. theme.js: the phrases in uk, en and cs, and the four animations.
    3. npm run typecheck && npm run test
`)
