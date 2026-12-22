// Player orders given the way a player gives them: left-click a cat, right-click the target, click the menu entry.
// CHECK=patrol (any clan) | nest (sky: Clovertail to the nursery) | rat (sky, shadow) | storm (any clan, from Menu > Dev)
// Waiting is done at 4x speed (the "3" key) because the test browser manages about one frame a second.
export default async ({ page, shot, cam, clan }) => {
  const check = process.env.CHECK ?? 'patrol'
  await page.evaluate(() => {
    const g = window.__game; g.simulation.timeOfDay = 11; g.simulation.nextWorldEventMs = 1e12
    // Finds a pixel that the game's own picking resolves to this target, with the camera brought over it.
    window.__aim = (type, id, zoom) => {
      const snap = g.simulation.getSnapshot()
      const thing = type === 'cat' ? snap.cats.find((c) => c.id === id) : type === 'prey' ? snap.prey.find((p) => p.id === id) : snap.objects.find((o) => o.id === id)
      const root = (type === 'cat' ? g.catVisuals : type === 'prey' ? g.preyVisuals : g.objectVisuals).get(id)?.root
      if (!thing || !root) return { miss: 'no such target' }
      if (zoom) { g.cameraFocus.set(thing.position.x, 2.8, thing.position.z); g.cameraZoom = zoom; g.updateCameraTransform() }
      g.renderer.render(g.scene, g.camera)
      const b = g.renderer.domElement.getBoundingClientRect(), v = g.camera.position.clone(), seen = {}
      for (const dy of [0.22, 0.1, 0.4, 0.02, 0.7, 1.1, 1.6]) for (const dx of [0, 0.25, -0.25, 0.6, -0.6]) for (const dz of [0, 0.4, -0.4]) {
        root.getWorldPosition(v); v.x += dx; v.y += dy; v.z += dz; v.project(g.camera)
        const x = b.left + (v.x + 1) / 2 * b.width, y = b.top + (1 - v.y) / 2 * b.height
        const hit = g.pickWorld(x, y); if (hit?.type === type && hit.id === id) return { x, y }
        seen[hit ? hit.type + ':' + hit.id : 'nothing'] = 1
      }
      return { miss: Object.keys(seen).join(', ') }
    }
    // How much of the screen around a target answers to it: the share of a 9x9 grid of pixels, 12 px apart.
    window.__footprint = (type, id) => {
      const root = (type === 'cat' ? g.catVisuals : type === 'prey' ? g.preyVisuals : g.objectVisuals).get(id).root
      const b = g.renderer.domElement.getBoundingClientRect(), v = g.camera.position.clone(); root.getWorldPosition(v); v.y += 0.3; v.project(g.camera)
      const cx = b.left + (v.x + 1) / 2 * b.width, cy = b.top + (1 - v.y) / 2 * b.height, n = {}
      for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) { const h = g.pickWorld(cx + i * 12, cy + j * 12); const k = h ? (h.id === id ? 'TARGET' : h.type + ':' + h.id) : 'ground'; n[k] = (n[k] ?? 0) + 1 }
      return n
    }
    window.__cat = (id) => { const c = g.simulation.getCat(id), a = c.currentAction; return { name: c.name, action: a ? `${a.actionId}[${a.source}]:${a.phase}` : 'idle', queue: c.queue.map((q) => `${q.actionId}[${q.source}]`), x: +c.position.x.toFixed(1), z: +c.position.z.toFixed(1), fatigue: Math.round(c.needs.fatigue), thought: c.recentThought } }
  })
  const toast = () => page.locator('.toast').textContent().catch(() => '')
  const state = (id) => page.evaluate((id) => window.__cat(id), id)
  // Left- or right-clicks a target with the real mouse. Cats move between frames, so a miss is retried.
  const click = async (type, id, button, zoom, done) => {
    for (let attempt = 1; attempt <= 6; attempt++) {
      const p = await page.evaluate(([t, i, z]) => window.__aim(t, i, z), [type, id, zoom])
      if (p.miss) { console.log(`  aim ${attempt} at ${type}:${id} found only: ${p.miss}`); await page.waitForTimeout(1200); continue }
      await page.mouse.click(p.x, p.y, { button }); await page.waitForTimeout(700)
      if (await done()) return attempt
    }
    return 0
  }
  const selected = (id) => () => page.evaluate((id) => window.__game.selectedCatId === id, id)
  // A right-click that lands on the ground beside a moving cat opens a "Move Here" menu instead; only a menu for a target ("Cat → Target") counts.
  const menuOpen = () => page.evaluate(() => { const m = document.querySelector('.context-menu'); return !m.classList.contains('hidden') && m.querySelector('.menu-header').innerText.includes('→') })
  // Picks an entry from the open right-click menu by its label.
  const choose = async (label) => {
    const entries = await page.locator('.context-menu .menu-action strong').allTextContents()
    const header = await page.locator('.context-menu .menu-header').innerText().catch(() => '')
    console.log('  menu:', header.replace(/\s+/g, ' '), '| entries:', entries.join(', ') || 'none')
    const i = entries.findIndex((e) => label.test(e)); if (i < 0) return false
    await page.locator('.context-menu .menu-action').nth(i).click(); await page.waitForTimeout(500)
    console.log('  toast:', await toast()); return true
  }
  const order = async (catId, type, targetId, label, zoom = 1.5) => {
    const a = await click('cat', catId, 'left', zoom, selected(catId)); if (!a) { console.log('  COULD NOT SELECT', catId); return false }
    const b = await click(type, targetId, 'right', zoom, menuOpen); if (!b) { console.log('  RIGHT-CLICK OPENED NO MENU; toast:', await toast()); return false }
    console.log(`  selected ${catId} on click ${a}, menu for ${type}:${targetId} on right-click ${b}`)
    return choose(label)
  }
  const fast = async () => { await page.keyboard.press('3'); console.log('  speed', await page.locator('[data-speed]').textContent()) }
  const waitFor = (fn, arg, ms) => page.waitForFunction(fn, arg, { timeout: ms, polling: 500 }).then(() => true).catch(() => false)

  if (check === 'patrol') {
    const pair = await page.evaluate(() => { const s = window.__game.simulation, w = s.getSnapshot().cats.filter((c) => c.role === 'warrior' && c.lifeState === 'living')
      let best = null; for (const a of w) for (const b of w) { if (a === b || !s.getAvailableTargetActions(a.id, { type: 'cat', id: b.id }).some((o) => o.actionId === 'patrol-together')) continue; const d = Math.hypot(a.position.x - b.position.x, a.position.z - b.position.z); if (!best || d < best.d) best = { a: a.id, b: b.id, d } } return best })
    console.log('PATROL', clan, JSON.stringify(pair)); if (!pair) return
    const ok = await order(pair.a, 'cat', pair.b, /Patrol Together/); console.log('  ordered:', ok); await shot('patrol-ordered'); if (!ok) return
    await fast()
    const seen = []; let legs = 0, mateLegs = 0, last = '', mlast = '', shotDone = false; const t0 = Date.now()
    while (Date.now() - t0 < 200000) {
      const [a, b] = [await state(pair.a), await state(pair.b)]
      if (a.action !== last) { last = a.action; seen.push(a.action); if (a.action.startsWith('patrol-sweep-leg') && a.action.endsWith('moving')) legs++ }
      if (b.action !== mlast) { mlast = b.action; if (b.action.startsWith('patrol-sweep-leg') && b.action.endsWith('moving')) mateLegs++ }
      if (legs >= 2 && !shotDone) { shotDone = true; await cam({ x: a.x, z: a.z, zoom: 1.1 }); await page.waitForTimeout(1500); await shot('patrol-route'); console.log('  on the route:', JSON.stringify(a), JSON.stringify(b)) }
      const busy = (c) => /patrol-(sweep-leg|together)/.test(c.action) || c.queue.some((q) => /patrol-(sweep-leg|together)/.test(q))
      if (seen.length > 1 && !busy(a) && !busy(b)) break
      await page.waitForTimeout(1500)
    }
    console.log(`  RESULT ${clan}: leader legs ${legs}, partner legs ${mateLegs}, finished ${Date.now() - t0 < 200000}; leader went: ${seen.join(' > ')}`)
    await shot('patrol-done')
  }

  if (check === 'nest') {
    const info = await page.evaluate(() => { const g = window.__game, c = g.simulation.getCat('clovertail'); c.needs.fatigue = Math.max(c.needs.fatigue, 45); const o = g.simulation.getSnapshot().objects.find((o) => o.id === c.homeObjectId); return { nest: o.id, label: o.label, x: o.position.x, z: o.position.z, fatigue: c.needs.fatigue } })
    console.log('NEST', JSON.stringify(info))
    // What the earlier test got wrong: how much of the den on screen actually answers a click, far out and close in.
    for (const zoom of [0.58, 1.0, 1.5]) { await cam({ x: info.x, z: info.z, zoom }); await page.waitForTimeout(2500); console.log(`  clickable share of the 9x9 grid over the nest at zoom ${zoom}:`, JSON.stringify(await page.evaluate((id) => window.__footprint('object', id), info.nest))); if (zoom === 1.0) await shot('nest-view') }
    const a = await click('cat', 'clovertail', 'left', 1.3, selected('clovertail')); console.log('  selected Clovertail on click', a)
    await cam({ x: info.x, z: info.z, zoom: 1.0 }); await page.waitForTimeout(2000)
    const b = await click('object', info.nest, 'right', 0, menuOpen); console.log('  nest menu on right-click', b, b ? '' : 'toast: ' + await toast())
    if (!b) return
    const ok = await choose(/Sleep in Nest/); await shot('nest-ordered'); if (!ok) return
    await fast()
    const slept = await waitFor(() => { const a = window.__game.simulation.getCat('clovertail').currentAction; return a?.actionId === 'sleep-in-nest' && a.phase === 'acting' }, null, 150000)
    const s = await state('clovertail'); console.log('  asleep in nest:', slept, JSON.stringify(s), 'distance from nest', Math.hypot(s.x - info.x, s.z - info.z).toFixed(1))
    await cam({ x: info.x, z: info.z, zoom: 1.7 }); await page.waitForTimeout(2500); await shot('nest-asleep')
    const woke = await waitFor(() => window.__game.simulation.getCat('clovertail').currentAction?.actionId !== 'sleep-in-nest', null, 90000)
    console.log('  RESULT: woke', woke, JSON.stringify(await state('clovertail')))
  }

  if (check === 'rat') {
    const pick = await page.evaluate(() => { const s = window.__game.simulation, snap = s.getSnapshot(); const rats = snap.prey.filter((p) => p.kind === 'rat' && p.available), w = snap.cats.filter((c) => c.role === 'warrior' && c.lifeState === 'living')
      let best = null; for (const r of rats) for (const c of w) { const d = Math.hypot(c.position.x - r.position.x, c.position.z - r.position.z); if (!best || d < best.d) best = { cat: c.id, rat: r.id, label: r.label, d: +d.toFixed(0), x: r.position.x, z: r.position.z } } return { ...best, rats: rats.length, fresh: snap.resources.freshKill } })
    console.log('RAT', clan, JSON.stringify(pick))
    await cam({ x: pick.x, z: pick.z, zoom: 1.5 }); await page.waitForTimeout(2500); await shot('rat-before')
    console.log('  clickable share of the 9x9 grid over the rat at zoom 1.5:', JSON.stringify(await page.evaluate((id) => window.__footprint('prey', id), pick.rat)))
    const ok = await order(pick.cat, 'prey', pick.rat, /Rat/); console.log('  ordered:', ok); await shot('rat-ordered'); if (!ok) return
    await fast()
    const struck = await waitFor((id) => { const a = window.__game.simulation.getCat(id).currentAction; return a?.category === 'prey' && a.phase !== 'moving' }, pick.cat, 200000)
    const mid = await state(pick.cat); console.log('  reached the rat and struck:', struck, JSON.stringify(mid)); await cam({ x: mid.x, z: mid.z, zoom: 1.9 }); await page.waitForTimeout(1500); await shot('rat-strike')
    await waitFor((id) => window.__game.simulation.getCat(id).currentAction?.category !== 'prey', pick.cat, 90000)
    const end = await page.evaluate(([c, r]) => { const s = window.__game.simulation, cat = s.getCat(c), rat = s.getSnapshot().prey.find((p) => p.id === r); return { carrying: cat.carryingPrey?.kind ?? cat.carryingPrey ?? null, ratStillThere: rat?.available, thought: cat.recentThought, fresh: s.getSnapshot().resources.freshKill } }, [pick.cat, pick.rat])
    console.log('  RESULT', clan, JSON.stringify(end)); await shot('rat-after')
  }

  if (check === 'storm') {
    const probe = () => page.evaluate(() => { const g = window.__game, s = g.simulation.getSnapshot(), e = s.activeWorldEvents.find((e) => e.kind === 'thunderstorm'), d = g.audio.getDebugSnapshot()
      // Loudness actually leaving the game's master output, read through an analyser (dB RMS over about 45 ms).
      let level = null; if (g.audio.masterGain && g.audio.audioContext) { if (!g.__an) { g.__an = g.audio.audioContext.createAnalyser(); g.__an.fftSize = 2048; g.audio.masterGain.connect(g.__an) } const f = new Float32Array(2048); g.__an.getFloatTimeDomainData(f); let q = 0; for (const x of f) q += x * x; level = q > 0 ? Math.round(10 * Math.log10(q / f.length)) : -Infinity }
      const cats = s.cats.filter((c) => c.lifeState === 'living'); const avg = (f) => +(cats.reduce((t, c) => t + f(c), 0) / cats.length).toFixed(1)
      return { storm: e ? `${Math.round(e.elapsedMs / 1000)}/${Math.round(e.durationMs / 1000)}s` : 'none', rainDrawn: g.stormRainGroup.visible, intensity: +g.thunderstormIntensity.toFixed(2), drops: g.stormRainDrops.length, dropsOnScreen: (() => { const b = g.renderer.domElement.getBoundingClientRect(), v = g.camera.position.clone(); let n = 0; for (const d of g.stormRainDrops) { d.mesh.getWorldPosition(v); v.project(g.camera); if (Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && (v.x + 1) / 2 * b.width < b.width - 380) n++ } return n })(), rainSpan: Math.round(g.thunderstormRainSpan), rainOpacity: +g.stormRainMaterial.opacity.toFixed(2), audio: d.contextState, level, beds: d.territory ? Object.fromEntries(Object.entries(d.territory.beds).map(([k, v]) => [k, +v.toFixed(3)])) : null, stress: avg((c) => c.needs.stress), exposure: avg((c) => c.condition.exposure), stormThoughts: cats.filter((c) => /thunder|storm|rain|lightning/i.test(c.recentThought)).length, alerts: [...document.querySelectorAll('[data-event-alerts] > *')].map((n) => n.innerText.replace(/\s+/g, ' ').trim()) } })
    await cam({ x: 0, z: 0, zoom: 0.8 }); await page.waitForTimeout(1500)
    console.log('STORM', clan, 'before', JSON.stringify(await probe())); await shot('storm-0-before')
    // The route a developer takes: Menu, Dev tab, the storm button, back to the game.
    await page.locator('[data-open-pause-menu]').click(); await page.waitForTimeout(800)
    const devToggle = page.locator('[data-pause-tab="dev"]'); if (!(await devToggle.isVisible())) { const t = page.locator('[data-toggle-dev-options]').first(); if (await t.count()) await t.click(); await page.waitForTimeout(500) }
    await devToggle.click({ timeout: 8000 }).catch(async (e) => { console.log('  Dev tab not clickable:', e.message.split('\n')[0]); console.log('  tabs:', await page.locator('[data-pause-tab]').evaluateAll((n) => n.map((x) => x.dataset.pauseTab + (x.hidden ? '(hidden)' : '')).join())) })
    await page.waitForTimeout(600); await shot('storm-1-devmenu')
    const btn = page.locator('[data-test-event="thunderstorm"]'); console.log('  storm button:', (await btn.count()) ? (await btn.innerText()).replace(/\s+/g, ' ') : 'MISSING')
    await btn.click({ timeout: 8000 }).catch((e) => console.log('  could not click storm button:', e.message.split('\n')[0]))
    await page.waitForTimeout(500); console.log('  toast:', await toast())
    const resume = page.locator('[data-close-pause-menu]'); if (await resume.isVisible()) await resume.click()
    await page.waitForTimeout(2500)
    const log = []; let peak = null, sawStart = false, cleared = null, endedAt = null; const t0 = Date.now()
    while (Date.now() - t0 < 420000) {
      const p = await probe(); const t = Math.round((Date.now() - t0) / 1000); log.push(`${t}s ${p.storm} rain=${p.rainDrawn}/${p.intensity} onScreen=${p.dropsOnScreen} level=${p.level}dB beds=${JSON.stringify(p.beds)} alerts=${JSON.stringify(p.alerts)}`)
      if (p.storm !== 'none' && !sawStart) { sawStart = true; console.log('  started', JSON.stringify(p)); await shot('storm-2-start'); await fast() }
      if (p.storm !== 'none' && p.intensity > 0.6 && !peak) { peak = p; console.log('  at strength', JSON.stringify(p)); await shot('storm-3-rain'); await cam({ x: 0, z: 0, zoom: 1.6 }); await page.waitForTimeout(2500); await shot('storm-3-rain-close'); await cam({ x: 0, z: 0, zoom: 0.8 }) }
      if (sawStart && p.storm === 'none' && endedAt === null) { endedAt = t; console.log('  ended', JSON.stringify(p)); await shot('storm-4-ended'); await page.keyboard.press('1') }
      if (endedAt !== null && p.alerts.length && !cleared) cleared = p.alerts
      if (endedAt !== null && !p.rainDrawn && t - endedAt > 12) { console.log('  after', JSON.stringify(p)); await shot('storm-5-after'); break }
      await page.waitForTimeout(1500)
    }
    console.log(log.join('\n'))
    console.log(`  RESULT ${clan}: started ${sawStart}, rain drawn at strength ${!!peak?.rainDrawn}, ended ${endedAt !== null}, notice after it ended: ${JSON.stringify(cleared)}`)
  }
}
