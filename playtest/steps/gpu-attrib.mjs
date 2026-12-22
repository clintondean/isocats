// What limits the frame rate on the graphics card. Run with GPU=1 UNCAPPED=1 (and DPR=2 for a dense display).
// Measures frames per second with resolution, shadows and shadow filtering changed in turn. ZOOM=1.6
export default async ({ page, clan }) => {
  await page.evaluate((z) => { const g = window.__game; g.simulation.nextWorldEventMs = 1e12; g.simulation.timeOfDay = 11; g.cameraFocus.set(0, 2.8, 0); g.cameraZoom = Number(z); g.updateCameraTransform(); window.__baseRatio = g.renderer.getPixelRatio() }, process.env.ZOOM ?? '1.6')
  const fps = async (label, on) => {
    if (on) await page.evaluate(on); await page.waitForTimeout(2500)
    const r = await page.evaluate(() => new Promise((res) => { let f = 0; const t0 = performance.now(); const t = () => { f++; if (performance.now() - t0 < 5000) requestAnimationFrame(t); else res(+(f / (performance.now() - t0) * 1000).toFixed(1)) }; requestAnimationFrame(t) }))
    console.log('GPU', clan, label.padEnd(28), r, 'fps')
  }
  const setRatio = (r) => `(() => { const g = window.__game; g.renderer.setPixelRatio(${r}); g.renderer.setSize(g.viewport.clientWidth, g.viewport.clientHeight, false) })()`
  console.log('GPU', clan, 'pixel ratio', await page.evaluate(() => window.__baseRatio), 'antialias', await page.evaluate(() => window.__game.renderer.getContext().getContextAttributes().antialias))
  await fps('as shipped')
  await fps('pixel ratio 1.5', new Function(setRatio(1.5)))
  await fps('pixel ratio 1', new Function(setRatio(1)))
  await fps('as shipped again', new Function(setRatio('window.__baseRatio')))
  await fps('shadow maps frozen', () => { window.__game.renderer.shadowMap.autoUpdate = false })
  await fps('plain PCF shadows', () => { const g = window.__game; g.renderer.shadowMap.autoUpdate = true; g.renderer.shadowMap.type = 1; g.renderer.shadowMap.needsUpdate = true; g.scene.traverse((o) => { if (o.material) for (const m of [].concat(o.material)) m.needsUpdate = true }) })
  await fps('no shadows received', () => { const g = window.__game; g.scene.traverse((o) => { if (o.isLight) o.castShadow = false }) })
}
