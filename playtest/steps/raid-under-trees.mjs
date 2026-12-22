// thunder (most trees): starts a raid, inspects the predator, then turns the camera until a tree canopy
// sits between the camera and the raid. The gold ring round the predator must still show through the leaves.
// KIND=fox-raid|badger-raid|dog-raid|rat-attack picks the raid (default fox-raid).
export default async ({ page, shot }) => {
  const kind = process.env.KIND ?? 'fox-raid'
  await page.evaluate(() => { window.__game.simulation.timeOfDay = 12 })
  console.log('trigger', kind, await page.evaluate((k) => window.__game.simulation.triggerWorldEvent(k), kind))
  await page.waitForFunction(() => window.__game.simulation.getSnapshot().activeWorldEvents.some((e) => e.predatorRaid), null, { timeout: 60000 }).catch(() => console.log('no raid'))
  const frame = (label) => page.evaluate((label) => {
    const g = window.__game, e = g.simulation.getSnapshot().activeWorldEvents.find((e) => e.predatorRaid)
    if (!e) return null
    const P = e.predatorRaid.predatorPosition
    g.predatorRaidCameraFocus = null; g.inspectTarget({ type: 'predator', id: e.id })
    const trees = g.simulation.getSnapshot().objects.filter((o) => o.kind === 'tree' && Math.hypot(o.position.x - P.x, o.position.z - P.z) < 14)
    // Score each view by how squarely the nearest canopy covers the line of sight to the predator.
    let best = null
    for (const pitch of [g.cameraPitch, 0.5, 0.42]) for (let i = 0; i < 72; i++) {
      g.cameraFocus.set(P.x, 2.8, P.z); g.cameraYaw = (i / 72) * Math.PI * 2; g.cameraPitch = pitch; g.cameraZoom = 1.2; g.updateCameraTransform()
      const c = g.camera.position, d = { x: c.x - P.x, y: c.y - P.y, z: c.z - P.z }, n = Math.hypot(d.x, d.y, d.z); d.x /= n; d.y /= n; d.z /= n
      for (const t of trees) for (const h of [2.6, 3.5, 4.4]) {
        const v = { x: t.position.x - P.x, y: g.objectVisuals.get(t.id).root.position.y + h - P.y, z: t.position.z - P.z }
        const along = v.x * d.x + v.y * d.y + v.z * d.z
        if (along <= 0) continue
        const off = Math.hypot(v.x - along * d.x, v.y - along * d.y, v.z - along * d.z)
        if (!best || off < best.off) best = { off: +off.toFixed(2), yaw: g.cameraYaw, pitch, tree: t.id, label: t.label }
      }
    }
    if (best) { g.cameraYaw = best.yaw; g.cameraPitch = best.pitch }
    g.cameraFocus.set(P.x, 2.8, P.z); g.cameraZoom = 1.2; g.updateCameraTransform()
    return { label, phase: e.predatorRaid.phase, x: +P.x.toFixed(1), z: +P.z.toFixed(1), trees: trees.length, best }
  }, label)
  // On the way in, wait until the predator passes behind a tree; then once more when the fight has started.
  for (let i = 0; i < 40; i++) {
    const f = await frame('entering'); console.log(JSON.stringify(f))
    if (!f || f.phase !== 'entering') { console.log('never passed behind a tree on the way in; run again'); break }
    if (f.best && f.best.off < 0.6) { await page.waitForTimeout(1500); await frame('entering'); await page.waitForTimeout(1200); await shot(kind + '-entering-covered'); break }
    await page.waitForTimeout(1200)
  }

  await page.waitForFunction(() => window.__game.simulation.getSnapshot().activeWorldEvents.some((e) => e.predatorRaid?.phase === 'fighting'), null, { timeout: 90000 }).catch(() => console.log('no fight'))
  console.log(JSON.stringify(await frame('fighting'))); await page.waitForTimeout(3000); await shot(kind + '-fighting-covered')
  // Same moment from the default angle, for comparison with nothing (or less) in the way.
  await page.evaluate(() => { const g = window.__game; g.cameraYaw += Math.PI; g.cameraPitch = 0.9; g.updateCameraTransform() }); await page.waitForTimeout(3000); await shot(kind + '-fighting-turned')

}
