// Renders public/icon.svg into the PNG icons phones ask for. Run after changing the icon:
//   npm run icons
// The PNGs are committed, so the build and CI never need this script.
import { readFile, writeFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'

const svg = await readFile(new URL('../public/icon.svg', import.meta.url), 'utf8')
const targets = [
  ['pwa-192.png', 192],
  ['pwa-512.png', 512],
  // The drawing keeps everything important inside the middle 66%, so one picture serves as maskable too.
  ['pwa-maskable-512.png', 512],
  ['apple-touch-icon.png', 180],
]

const browser = await chromium.launch()
for (const [name, size] of targets) {
  const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 })
  await page.setContent(
    `<style>html,body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`,
  )
  const png = await page.screenshot({ type: 'png' })
  await writeFile(new URL(`../public/${name}`, import.meta.url), png)
  await page.close()
  console.log(`${name} ${size}×${size}`)
}
await browser.close()
