// Close portraits of cats for judging the models and poses. CATS=Bluestar,Cloudkit picks cats by name
// (default: the leader, an apprentice and a kit). ZOOM=5, PITCH=0.5, VIEWS=3 angles each. WAIT=ms before the first shot.
// ACT=sleep|walk|sit holds the cats in that state where the dev hooks allow it.
export default async ({ page, shot, cam, clan }) => {
  await page.evaluate(() => { const g = window.__game; g.simulation.timeOfDay = 11; g.simulation.nextWorldEventMs = 1e12 })
  await page.waitForTimeout(Number(process.env.WAIT ?? 1500))
  const wanted = (process.env.CATS ?? '').split(',').filter(Boolean)
  const cats = await page.evaluate((wanted) => { const all = window.__game.simulation.getSnapshot().cats.filter((c) => c.lifeState === 'living')
    const pick = wanted.length ? all.filter((c) => wanted.includes(c.name)) : [all[0], all.find((c) => c.role === 'apprentice'), all.find((c) => c.role === 'kit')].filter(Boolean)
    return pick.map((c) => ({ id: c.id, name: c.name, role: c.role })) }, wanted)
  const zoom = Number(process.env.ZOOM ?? 2.4), pitch = Number(process.env.PITCH ?? 0.5), views = Number(process.env.VIEWS ?? 3)
  for (const c of cats) {
    for (let v = 0; v < views; v++) {
      const p = await page.evaluate((id) => { const c = window.__game.simulation.getCat(id); return { x: c.position.x, z: c.position.z, facing: c.facing, action: c.currentAction?.actionId, phase: c.currentAction?.phase } }, c.id)
      // Yaw is set relative to the way the cat faces, so the first view is always three-quarters from the front.
      await cam({ x: p.x, z: p.z, zoom, pitch, yaw: p.facing + Math.PI + 0.6 + v * (Math.PI * 2 / views) })
      // MAG magnifies past the game's own zoom limit; the camera target is the cat's body, not the ground.
      await page.evaluate(({ id, mag }) => { const g = window.__game; const v = g.catVisuals.get(id); const w = v.body.getWorldPosition(g.camera.position.clone()); g.cameraFocus.set(w.x, w.y, w.z); g.updateCameraTransform(); g.camera.zoom = mag; g.camera.updateProjectionMatrix() }, { id: c.id, mag: Number(process.env.MAG ?? 3) })
      await page.waitForTimeout(150)
      await shot(`${c.name.toLowerCase()}-${v}`)
      if (v === 0) console.log('STUDIO', clan, c.name, c.role, p.action ?? 'idle', p.phase ?? '')
    }
  }
}
