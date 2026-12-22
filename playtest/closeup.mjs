// usage: node closeup.mjs <clan> <tag> <steps file>   needs the dev server on 4173 (PORT=); GPU=1 uses the real graphics card (UNCAPPED=1 lifts the frame-rate cap, DPR=2 sets display scaling); exposes the game as window.__game via route patching only
import { chromium } from 'playwright-core'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
const [clan, tag, stepsFile = './steps/camps-and-drink.mjs'] = process.argv.slice(2)
const outDir = path.resolve('out'); fs.mkdirSync(outDir, { recursive: true })
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: process.env.GPU ? ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=d3d11', ...(process.env.UNCAPPED ? ['--disable-frame-rate-limit', '--disable-gpu-vsync'] : [])] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const bail = async (e) => { console.log('BAIL', e?.stack ?? e); await browser.close().catch(() => {}); process.exit(1) }
process.on('uncaughtException', bail); process.on('unhandledRejection', bail); process.on('SIGTERM', () => bail('SIGTERM')); setTimeout(() => bail('time limit'), Number(process.env.LIMIT ?? 230) * 1000).unref()
const page = await browser.newPage({ viewport: { width: Number((process.env.VIEW ?? '1440x900').split('x')[0]), height: Number((process.env.VIEW ?? '1440x900').split('x')[1]) }, deviceScaleFactor: Number(process.env.DPR ?? 1) }); page.setDefaultTimeout(240000)
const logs = []
page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) logs.push(`[${m.type()}] ${m.text()}`) })
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.stack || e.message}`))
await page.routeWebSocket(/.*/, () => {})
await page.route(/\/src\/engine\/game\.ts/, async (route) => {
  const r = await route.fetch(); let b = await r.text()
  b = b.replace('this.configureRenderer();', 'globalThis.__game = this; globalThis.__prep?.(this); this.configureRenderer();')
  b = b.replace('Math.min(40, rawFrameDeltaMs)', 'Math.min(250, rawFrameDeltaMs)')
  if (process.env.ANTIALIAS === '0') b = b.replace('antialias: true', 'antialias: false')
  await route.fulfill({ response: r, body: b })
})
// COUNT_PROGRAMS=1 counts, per kind of object and material, how often three.js has to re-resolve a shader (window.__gp).
if (process.env.COUNT_PROGRAMS) await page.route(/deps\/three\.js/, async (route) => { const r = await route.fetch(); let b = await r.text(); b = b.replace('function getProgram(material, scene, object) {', 'function getProgram(material, scene, object) { { const G = (globalThis.__gp ??= {}); const k = object.type + "|" + material.type + "|transparent=" + material.transparent + "|v=" + material.version + "|" + (object.name || object.parent?.type); G[k] = (G[k] ?? 0) + 1 }'); await route.fulfill({ response: r, body: b }) })
await page.addInitScript(() => {
  const S = (window.__gl = { draws: 0, tris: 0 })
  for (const P of [WebGL2RenderingContext.prototype]) {
    for (const n of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
      const o = P[n]; P[n] = function (...a) { S.draws++; S.tris += (n.startsWith('drawElements') ? a[1] : a[2]) / 3 * (n.endsWith('Instanced') ? a[a.length - 1] : 1); return o.apply(this, a) }
    }
  }
})
if (process.env.PREP) await page.addInitScript((p) => { const P = JSON.parse(p); window.__prep = (g) => { const objs = g.simulation.getSnapshot().objects.filter((o) => o.kind === 'nest' || o.kind === 'medicine-den'); console.log('dens', objs.length); if (P.rock) g.simulation.getSnapshot().objects.forEach((o) => { if (o.id.startsWith('carrionplace-') && o.kind === 'lookout-rock') o.rockVariant = 'rubbish-heap' }); if (P.styles) objs.forEach((o, i) => { o.denStyle = P.styles[i % P.styles.length] }); if (P.cliffs) Object.defineProperty(g.world.terrain, 'cliffWalls', { value: P.cliffs, configurable: true }) } }, process.env.PREP)
await page.goto(`http://127.0.0.1:${process.env.PORT ?? 4173}/isocats/`, { waitUntil: 'load' })
await page.waitForTimeout(2500)
const names = { thunder: 'ThunderClan', river: 'RiverClan', shadow: 'ShadowClan', wind: 'WindClan', sky: 'SkyClan' }
const box = await page.locator('[data-world-map-canvas]').boundingBox()
let hit = null
outer: for (let gy = 0.15; gy < 0.9; gy += 0.05) for (let gx = 0.1; gx < 0.95; gx += 0.04) {
  const x = box.x + box.width * gx, y = box.y + box.height * gy
  await page.mouse.move(x, y); await page.waitForTimeout(40)
  if ((await page.locator('[data-map-status-title]').textContent()) === names[clan]) { hit = { x, y }; break outer }
}
if (!hit) { console.log('NO TERRITORY'); process.exit(1) }
await page.mouse.click(hit.x, hit.y); await page.waitForTimeout(1500)
const restart = page.locator('[data-launch-restart]')
if (await restart.isVisible()) await restart.click()
await page.waitForFunction(() => window.__game?.cliffWalls !== undefined && window.__game?.catVisuals?.size > 0, null, { timeout: 240000 }).catch((e) => console.log('NO GAME', e.message))
await page.waitForTimeout(4000)
const shot = async (n) => { await page.screenshot({ path: `${outDir}/${tag}-${clan}-${n}.png` }) }
const perf = () => page.evaluate(() => new Promise((res) => { const g = window.__game; let f = 0, c = 0, t = 0; const t0 = performance.now(); const tick = () => { f++; c += g.renderer.info.render.calls; t += g.renderer.info.render.triangles; if (performance.now() - t0 > 6000 && f > 5) res({ frames: f, fps: +(f / (performance.now() - t0) * 1000).toFixed(2), draws: Math.round(c / f), ktris: Math.round(t / f / 1000) }); else requestAnimationFrame(tick) }; requestAnimationFrame(tick) }))
const cam = (o) => page.evaluate((o) => { const g = window.__game; if (o.x !== undefined) g.cameraFocus.set(o.x, 2.8, o.z); if (o.yaw !== undefined) g.cameraYaw = o.yaw; if (o.dyaw) g.cameraYaw += o.dyaw; if (o.pitch) g.cameraPitch = o.pitch; if (o.zoom) g.cameraZoom = o.zoom; g.updateCameraTransform() }, o)
try { const steps = (await import(pathToFileURL(path.resolve(stepsFile)).href)).default; await steps({ page, shot, perf, cam, clan, tag }) } catch (e) { console.log('STEP ERROR', e.stack) }
console.log('LOGS:\n' + [...new Set(logs)].slice(0, 20).join('\n').slice(0, 4000))
await browser.close(); process.exit(0)
