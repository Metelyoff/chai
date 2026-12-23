// Creates a lesson: one config file that joins a mechanic, a theme and a content set.
//
//   npm run new:lesson -- numbers-comet --mechanic choose --theme space --content numbers
//
// The lesson appears in the menu and is picked up by the tests as soon as the file exists.
import { existsSync } from 'node:fs'
import { readFile, writeFile } from 'node:fs/promises'
import { at, catalogue, fail, isId, parseArgs, render } from './lib.mjs'

const { id, options } = parseArgs(process.argv.slice(2))
const have = catalogue()

const usage = `Usage: npm run new:lesson -- <id> --mechanic <name> --theme <name> --content <name> [--topic <name>]

  mechanics: ${have.mechanics.join(', ')}
  themes:    ${have.themes.join(', ')}
  content:   ${have.contents.join(', ')}`

if (!id) fail(usage)
if (!isId(id)) fail(`"${id}" is not a valid id: use lowercase words joined by hyphens, like numbers-comet.`)
if (have.lessons.includes(id)) fail(`Lesson "${id}" already exists: src/lessons/${id}.js`)

const { mechanic, theme, content } = options
if (!mechanic || !theme || !content) fail(usage)
if (!have.mechanics.includes(mechanic)) fail(`Unknown mechanic "${mechanic}". There are: ${have.mechanics.join(', ')}`)
if (!have.themes.includes(theme)) {
  fail(`Unknown theme "${theme}". There are: ${have.themes.join(', ')}\n  Make one with: npm run new:theme -- ${theme}`)
}
if (!have.contents.includes(content)) fail(`Unknown content "${content}". There are: ${have.contents.join(', ')}`)

const topic = options.topic ?? content
const topics = await readFile(at('src/topics.js'), 'utf8')
if (!topics.includes(`id: '${topic}'`)) {
  fail(`Unknown topic "${topic}". Add it to src/topics.js first, or pass --topic with an existing one.`)
}

// The new lesson goes last in its topic.
let order = 1
for (const lesson of have.lessons) {
  const source = await readFile(at(`src/lessons/${lesson}.js`), 'utf8')
  if (!source.includes(`topic: '${topic}'`)) continue
  order = Math.max(order, Number(source.match(/order:\s*(\d+)/)?.[1] ?? 0) + 1)
}

const path = `src/lessons/${id}.js`
if (existsSync(at(path))) fail(`${path} already exists.`)
await writeFile(
  at(path),
  await render('lesson.js.tpl', { ID: id, TOPIC: topic, ORDER: order, MECHANIC: mechanic, THEME: theme, CONTENT: content }),
)

console.log(`
  Created ${path}

  Next:
    1. Write the title in uk, en and cs, and the levels, each with its note for parents.
    2. npm run dev, open #/dev and play it on a phone-sized screen, both ways up.
    3. npm run typecheck && npm run test && npm run build && npm run e2e
`)
