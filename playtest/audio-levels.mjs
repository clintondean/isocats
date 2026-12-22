import { chromium } from 'playwright-core'
import fs from 'node:fs'
const [mode, ...clans] = process.argv.slice(2)
setTimeout(() => { console.log(mode, clans.join(), 'WATCHDOG: gave up'); browser.close().catch(() => {}).finally(() => process.exit(3)) }, mode === 'alerts' ? 540000 : 75000).unref()
const browser = await chromium.launch({ channel: 'msedge', headless: true })
try {
  const page = await browser.newPage(); await page.routeWebSocket(/.*/, () => {}); await page.goto(`http://127.0.0.1:${process.env.PORT ?? 4173}/isocats/`, { waitUntil: 'domcontentloaded' })
  await page.addScriptTag({ content: fs.readFileSync(new URL('./audio-page.js', import.meta.url), 'utf8') })
  const R = (o) => page.evaluate((x) => window.AudioLab.render(x), o)
  for (const clan of clans) {
    if (mode === 'storm') { const r = await R({ clan, seconds: 90, seed: 7, time: 12, season: 'greenleaf', storm: true }); console.log(clan, 'storm rms', r.rms, 'dBA', r.dBA, 'peak', r.peak, `sec[${r.secLo}..${r.secHi}]`) }
    if (mode === 'night') { const r = await R({ clan, seconds: 120, seed: 7, time: 0, season: 'greenleaf' }); console.log(clan, 'night rms', r.rms, 'dBA', r.dBA, 'peak', r.peak, 'calls/min', r.perMin) }
    // alerts: every sting against the loudest moment of a storm, a day and a night, zoomed right out, at the default zoom and right in.
    if (mode === 'alerts') for (const scene of (process.env.SCENES ?? 'storm,day,night').split(',')) for (const zoom of (process.env.ZOOMS ?? '0.17,0.58,2.4').split(',').map(Number)) {
      const kinds = (process.env.KINDS ?? 'chime,birth,ceremony,storm-clear,pulse,storm,falling,raid,death').split(',')
      const r = await page.evaluate((x) => window.AudioLab.headroom(x), { clan, scene, zoom, kinds, settings: process.env.MAXED ? { masterVolume: 1, ambientVolume: 1, alertsVolume: 1 } : {} })
      const worst = Math.min(...kinds.map((k) => r.alerts[k].headroom))
      console.log(`${clan} ${scene} zoom ${zoom}: background rms ${r.bgRms} loudest 0.4s ${r.bgLoudest} (at ${r.bgLoudestAt}s) sample peak ${r.bgSamplePeak} | worst headroom ${worst} dB ${worst >= 6 ? 'ok' : 'UNDER 6 dB'}`)
      console.log('   ' + kinds.map((k) => `${k} ${r.alerts[k].sting}/${r.alerts[k].under}=+${r.alerts[k].headroom} (open ${r.alerts[k].open})`).join(' | '))
    }
    if (mode === 'max') { const r = await R({ clan, seconds: 60, seed: 5, time: 12, season: 'leafbare', storm: true, zoom: 2.4, settings: { masterVolume: 1, ambientVolume: 1, alertsVolume: 1 }, alert: 'raid', alertAt: 52.54 }); console.log(clan, 'STORM+MAX+raid peak', r.peak) }
  }
  if (mode === 'stop') console.log(await page.evaluate(async () => {
    const A = await import('/isocats/src/render/ambience.ts'), E = await import('/isocats/src/render/ambienceEngine.ts'); const w = Object.values(await import('/isocats/src/world/windClanWorld.ts')).find((v) => v && v.layout && v.terrain)
    const all = A.createClanAmbience(w), amb = { ...all, calls: [], beds: all.beds.filter((b) => b.stormOnly) }, SR = 44100, out = {}
    for (const how of ['storm ends', 'dispose', 'never stormed']) { const c = new OfflineAudioContext(1, SR * 40, SR), e = new E.AmbienceEngine(c, c.destination, amb); let beds = null
      for (let t = 0; t < 40; t += 0.25) c.suspend(t).then(() => { const s = how !== 'never stormed' && t < 15; if (how === 'dispose' && t === 15) e.dispose(); e.update({ conditions: A.getAmbienceConditions({ timeOfDay: 12, currentSeason: 'greenleaf', activeWorldEvents: s || how === 'dispose' ? [{ kind: 'thunderstorm', elapsedMs: t * 1000, durationMs: 30000 }] : [] }), position: { x: 0, y: 0, z: 0 }, view: { zoom: 0.58, minZoom: 0.17, maxZoom: 2.4, aspect: 1.6 }, audible: true }); beds = Object.keys(e.getDebugSnapshot().beds); c.resume() })
      const d = (await c.startRendering()).getChannelData(0); let last = -1; for (let i = d.length - 1; i >= 0; i--) if (d[i] !== 0) { last = i; break } const rms = (a, b) => { let q = 0; for (let i = a * SR; i < b * SR; i++) q += d[i] ** 2; return window.AudioLab.db(Math.sqrt(q / ((b - a) * SR))) }
      out[how] = { rmsStart: rms(0, 1), rmsStorm: rms(10, 15), after2to3s: rms(17, 18), after4to5s: rms(19, 20), lastNonZeroSample: +(last / SR).toFixed(2), bedsLeft: beds } }
    return JSON.stringify(out, null, 1) }))
} finally { await browser.close() }
