// Where a frame's time goes. Wraps the stages of the game loop and reports average ms per frame for each,
// plus draw calls and triangles, at three zoom levels. GPU=1 uses the real graphics card (true frame rate);
// without it the software renderer gives honest script timings but a meaningless frame rate.
// FRAMES=60 frames per view; STORM=1 measures during a storm; SPEED=3 presses that speed key first.
export default async ({ page, clan }) => {
  const frames = Number(process.env.FRAMES ?? 60)
  console.log('GL', await page.evaluate(() => { const gl = window.__game.renderer.getContext(); const e = gl.getExtension('WEBGL_debug_renderer_info'); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'unknown' }))
  await page.evaluate(() => {
    const g = window.__game, T = (window.__t = {}), C = (window.__c = {})
    const wrap = (obj, name, label = name) => { const o = obj[name]; if (typeof o !== 'function') { console.warn('no ' + label); return }; obj[name] = function (...a) { const t = performance.now(); try { return o.apply(this, a) } finally { T[label] = (T[label] ?? 0) + performance.now() - t; C[label] = (C[label] ?? 0) + 1 } } }
    for (const n of ['updateCameraKeys', 'consumeMajorEvents', 'updateThunderstorm', 'applyTimeOfDayLighting', 'updateVisuals', 'updatePredatorRaidCameraFocus', 'syncStormAlert', 'updateHighlights', 'refreshCameraReadouts', 'refreshHud', 'refreshUi', 'renderToast', 'renderEventAlerts', 'renderBirthNamingPrompts', 'renderNewcomerDecisionCard']) wrap(g, n)
    wrap(g.simulation, 'update', 'sim.update'); wrap(g.simulation, 'getSnapshot', 'sim.getSnapshot')
    for (const n of ['updateListener', 'updateAmbient', 'playCues']) wrap(g.audio, n, 'audio.' + n)
    wrap(g.renderer, 'render', 'renderer.render')
    const anim = g.animate; g.animate = function () { const t = performance.now(); anim(); T.frame = (T.frame ?? 0) + performance.now() - t; C.frame = (C.frame ?? 0) + 1 }
    // The loop re-arms itself with the original closure; hand it ours on the next tick.
    const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (cb) => raf(cb === anim ? g.animate : cb)
    g.simulation.nextWorldEventMs = 1e12
  })
  if (process.env.SPEED) await page.keyboard.press(process.env.SPEED)
  if (process.env.STORM) { await page.evaluate(() => { const g = window.__game; g.triggerTestModeWorldEvent('thunderstorm') }); await page.waitForTimeout(9000) }
  const zooms = await page.evaluate(() => { const g = window.__game; return [g.minimumCameraZoom, 0.58, 1.6] })
  for (const zoom of zooms) {
    await page.evaluate((z) => { const g = window.__game; g.cameraFocus.set(0, 2.8, 0); g.cameraZoom = z; g.updateCameraTransform() }, zoom)
    await page.waitForTimeout(1500)
    const r = await page.evaluate((frames) => new Promise((res) => {
      const g = window.__game, T = window.__t, C = window.__c
      for (const k in T) { T[k] = 0; C[k] = 0 }
      const t0 = performance.now(), f0 = C.frame; let draws = 0, tris = 0, n = 0, worst = 0, last = t0
      const tick = () => {
        const now = performance.now(); worst = Math.max(worst, now - last); last = now
        draws += g.renderer.info.render.calls; tris += g.renderer.info.render.triangles; n++
        if (C.frame - f0 >= frames || now - t0 > 90000) {
          const f = C.frame, per = {}
          for (const k in T) if (T[k] / f >= 0.02) per[k] = +(T[k] / f).toFixed(2)
          res({ frames: f, fps: +(f / (now - t0) * 1000).toFixed(1), worstGapMs: Math.round(worst), draws: Math.round(draws / n), ktris: Math.round(tris / n / 1000), geometries: g.renderer.info.memory.geometries, textures: g.renderer.info.memory.textures, programs: g.renderer.info.programs.length, perFrameMs: Object.fromEntries(Object.entries(per).sort((a, b) => b[1] - a[1])) })
        } else requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    }), frames)
    console.log('PERF', clan, 'zoom', +zoom.toFixed(2), JSON.stringify(r))
  }
}
