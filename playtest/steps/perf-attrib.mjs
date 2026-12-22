// Attributes frame time: measures the frame with parts of the scene switched off. ZOOM=min|0.58|1.6
// "no shadow pass" freezes the shadow maps (no shader rebuild), so the difference is the cost of drawing shadows.
export default async ({ page, clan }) => {
  await page.evaluate((zoomArg) => { const g = window.__game; g.simulation.nextWorldEventMs = 1e12; g.cameraFocus.set(0, 2.8, 0); g.cameraZoom = zoomArg === 'min' ? g.minimumCameraZoom : Number(zoomArg); g.updateCameraTransform()
    const o = g.renderer.render.bind(g.renderer); const R = (window.__r = { t: 0, n: 0, d: 0, hide: [], empty: false })
    g.renderer.render = (scene, camera) => { for (const h of R.hide) h.visible = false; const t = performance.now(); if (R.empty) { g.scene.visible = false; o(scene, camera); g.scene.visible = true } else o(scene, camera); R.t += performance.now() - t; R.n++; R.d += g.renderer.info.render.calls; for (const h of R.hide) h.visible = true } }, process.env.ZOOM ?? 'min')
  const measure = async (label, on) => {
    await page.evaluate(() => { const g = window.__game, R = window.__r; R.hide = []; R.empty = false; g.renderer.shadowMap.autoUpdate = true })
    if (on) await page.evaluate(on); await page.waitForTimeout(700)
    const r = await page.evaluate(() => new Promise((res) => { const R = window.__r; R.t = 0; R.n = 0; R.d = 0; const t0 = performance.now(); setTimeout(() => res({ renderMs: +(R.t / R.n).toFixed(2), fps: +(R.n / (performance.now() - t0) * 1000).toFixed(1), mainDraws: Math.round(R.d / R.n) }), 4000) }))
    console.log('ATTRIB', clan, label.padEnd(34), JSON.stringify(r))
  }
  const roots = (maps) => `(() => { const g = window.__game; return [${maps.map((m) => `...[...g.${m}.values()].map((v) => v.root)`).join(',')}] })()`
  await measure('baseline')
  await measure('empty scene', () => { window.__r.empty = true })
  await measure('no shadow pass', () => { window.__game.renderer.shadowMap.autoUpdate = false })
  await measure('cats hidden', new Function(`window.__r.hide = ${roots(['catVisuals'])}`))
  await measure('prey hidden', new Function(`window.__r.hide = ${roots(['preyVisuals'])}`))
  await measure('objects hidden', new Function(`window.__r.hide = ${roots(['objectVisuals'])}`))
  await measure('cats+prey+objects hidden', new Function(`window.__r.hide = ${roots(['catVisuals', 'preyVisuals', 'objectVisuals'])}`))
  await measure('all hidden, no shadow pass', new Function(`window.__r.hide = ${roots(['catVisuals', 'preyVisuals', 'objectVisuals'])}; window.__game.renderer.shadowMap.autoUpdate = false`))
  await measure('baseline again')
}
