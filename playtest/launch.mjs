// usage: node launch.mjs <outDir> [clan] [waitSecondsInGame]   PORT=4180 checks `npm run preview -- --port 4180`
// Opens the launcher, screenshots the map, optionally clicks a clan territory and screenshots the camp.
import { chromium } from 'playwright-core'
import fs from 'node:fs'
const [outDir, clan, waitArg = '8'] = process.argv.slice(2)
fs.mkdirSync(outDir, { recursive: true })
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
const logs = []
page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) logs.push(`[${m.type()}] ${m.text()}`) })
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.stack || e.message}`))
page.on('requestfailed', (r) => logs.push(`[requestfailed] ${r.url()} ${r.failure()?.errorText}`))
page.on('response', (r) => { if (r.status() >= 400) logs.push(`[http ${r.status()}] ${r.url()}`) })
await page.goto(`http://127.0.0.1:${process.env.PORT ?? 4173}/isocats/`, { waitUntil: 'networkidle' })
await page.waitForTimeout(2500)
await page.screenshot({ path: `${outDir}/map.png` })
if (clan) {
  // scan the map canvas for the clan's territory by hovering and reading the status title
  const names = { thunder: 'ThunderClan', river: 'RiverClan', shadow: 'ShadowClan', wind: 'WindClan', sky: 'SkyClan' }
  const box = await page.locator('[data-world-map-canvas]').boundingBox()
  let hit = null
  outer: for (let gy = 0.15; gy < 0.9; gy += 0.05) for (let gx = 0.1; gx < 0.95; gx += 0.04) {
    const x = box.x + box.width * gx, y = box.y + box.height * gy
    await page.mouse.move(x, y)
    await page.waitForTimeout(40)
    const title = await page.locator('[data-map-status-title]').textContent()
    if (title === names[clan]) { hit = { x, y }; break outer }
  }
  if (!hit) { console.log('COULD NOT FIND TERRITORY', clan); }
  else {
    await page.mouse.click(hit.x, hit.y)
    await page.waitForTimeout(1500)
    const restart = page.locator('[data-launch-restart]')
    if (await restart.isVisible()) await restart.click()
    await page.waitForTimeout(Number(waitArg) * 1000)
    await page.screenshot({ path: `${outDir}/${clan}-camp.png` })
    console.log('HUD TEXT:', (await page.locator('[data-clan-root]').innerText()).replace(/\n+/g, ' | ').slice(0, 1500))
  }
}
console.log('LOGS:\n' + [...new Set(logs)].slice(0, 40).join('\n'))
await browser.close()
