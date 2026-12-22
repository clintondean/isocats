// Watches the drawing resolution adapt. Run with GPU=1 and DPR=2; add UNCAPPED=1 and a large VIEW=2560x1440
// to make the graphics card the limit. Prints pixel ratio and frames per second every 1.5 s. ZOOM=1.6
export default async ({ page, clan }) => {
  await page.evaluate((z) => { const g = window.__game; g.simulation.nextWorldEventMs = 1e12; g.simulation.timeOfDay = 11; g.cameraFocus.set(0, 2.8, 0); g.cameraZoom = Number(z); g.updateCameraTransform(); window.__f = 0; const t = () => { window.__f++; requestAnimationFrame(t) }; requestAnimationFrame(t) }, process.env.ZOOM ?? '1.6')
  console.log('RES', clan, 'antialias', await page.evaluate(() => window.__game.renderer.getContext().getContextAttributes().antialias), 'device ratio', await page.evaluate(() => devicePixelRatio))
  let last = await page.evaluate(() => window.__f)
  for (let i = 0; i < Number(process.env.TICKS ?? 10); i++) {
    await page.waitForTimeout(1500)
    const r = await page.evaluate(() => { const g = window.__game; return { f: window.__f, ratio: g.pixelRatio, buffer: g.renderer.domElement.width + 'x' + g.renderer.domElement.height, smoothedMs: +g.fpsSampleMs.toFixed(1), locked: g.resolutionLockedUntil > performance.now() } })
    console.log('RES', clan, `${((i + 1) * 1.5).toFixed(1)}s`, 'ratio', r.ratio, r.buffer, 'fps', ((r.f - last) / 1.5).toFixed(0), 'smoothed ms', r.smoothedMs, r.locked ? 'LOCKED' : ''); last = r.f
  }
}
