// A strip of frames of one cat seen from the side, for judging gait and poses, plus its gait numbers.
// WANT=walk|run|sit|sleep|any picks a cat in that state (waits up to 40 s for one). FRAMES=6, GAP=70 ms, MAG=3.
export default async ({ page, shot, cam, clan }) => {
  await page.evaluate(() => { const g = window.__game; g.simulation.timeOfDay = 11; g.simulation.nextWorldEventMs = 1e12 })
  const want = process.env.WANT ?? 'walk'
  let id = null
  for (let i = 0; i < 80 && !id; i++) {
    id = await page.evaluate((want) => { const g = window.__game; for (const c of g.simulation.getSnapshot().cats) { const v = g.catVisuals.get(c.id); if (!v || c.lifeState !== 'living') continue; const m = v.motion
      const ok = want === 'any' ? true : want === 'walk' ? m.move > 0.9 && m.gait < 0.5 && m.speed > 0.8 : want === 'run' ? m.move > 0.9 && m.gait > 1.5 : want === 'trot' ? m.move > 0.9 && m.gait > 0.7 && m.gait < 1.3 : want === 'sit' ? m.sit > 0.95 : want === 'loaf' ? m.loaf > 0.95 : want === 'sleep' ? c.currentAction?.actionId === 'sleep-in-nest' && c.currentAction.phase === 'acting' && c.currentAction.elapsedMs > c.currentAction.durationMs * 0.5 : c.currentAction?.actionId === want && c.currentAction.phase === 'acting' && m.move < 0.1
      if (ok && (!window.__kitOnly || v.stage === 'kit')) return c.id } return null }, want)
    if (!id) await page.waitForTimeout(500)
  }
  if (!id) { console.log('MOTION', clan, 'no cat found doing', want); return }
  for (let f = 0; f < Number(process.env.FRAMES ?? 6); f++) {
    const info = await page.evaluate(({ id, mag, side }) => { const g = window.__game; const c = g.simulation.getCat(id); const v = g.catVisuals.get(id); const w = v.body.getWorldPosition(g.camera.position.clone())
      g.cameraYaw = c.facing + Math.PI + side; g.cameraPitch = 0.44; g.cameraZoom = 2.4; g.cameraFocus.set(w.x, w.y, w.z); g.updateCameraTransform(); g.camera.zoom = mag; g.camera.updateProjectionMatrix()
      const m = v.motion; return { name: c.name, stage: v.stage, action: c.currentAction?.actionId, phase: c.currentAction?.phase, speed: +m.speed.toFixed(2), gait: +m.gait.toFixed(2), cycle: +m.cycle.toFixed(2), move: +m.move.toFixed(2), sit: +m.sit.toFixed(2) } }, { id, mag: Number(process.env.MAG ?? 3), side: Number(process.env.SIDE ?? Math.PI / 2) })
    await page.waitForTimeout(Number(process.env.GAP ?? 70))
    await shot(`${want}-${f}`)
    console.log('MOTION', clan, JSON.stringify(info))
  }
}
