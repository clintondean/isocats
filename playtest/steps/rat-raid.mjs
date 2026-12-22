// real UI click on the predator, rat raid, sleeping cats, rat prey
export default async ({ page, shot, cam, perf }) => {
  await page.evaluate(() => { window.__game.simulation.timeOfDay = 12 })
  const sleep = await page.evaluate(() => { const g = window.__game, s = g.simulation, snap = s.getSnapshot(); const den = snap.objects.find((o) => o.denStyle && o.kind === 'nest' && o.id.includes('warrior')); const out = []; for (const cat of snap.cats.filter((c) => c.role === 'warrior').slice(0, 2)) { const a = s.getAvailableTargetActions(cat.id, { type: 'object', id: den.id }).find((a) => a.actionId === 'sleep-in-nest'); out.push(cat.name, a ? s.queuePlayerAction(cat.id, a) : 'n/a') } g.__den = den; return { den: den.id, out, x: den.position.x, z: den.position.z } })
  console.log(JSON.stringify(sleep))
  await page.waitForFunction(() => window.__game.simulation.getSnapshot().cats.some((c) => c.currentAction?.actionId === 'sleep-in-nest' && c.currentAction.phase === 'acting'), null, { timeout: 60000 }).catch(() => console.log('nobody slept'))
  await cam({ x: sleep.x, z: sleep.z, zoom: 1.7 }); await page.waitForTimeout(3500); await shot('sleep')
  const rat = await page.evaluate(() => { const g = window.__game; const p = g.simulation.getSnapshot().prey.find((p) => p.kind === 'rat'); return p && { x: p.position.x, z: p.position.z } })
  if (rat) { await cam({ ...rat, zoom: 2.4 }); await page.waitForTimeout(1500); await shot('ratprey') } else console.log('no rat prey')
  console.log('trigger', await page.evaluate(() => window.__game.simulation.triggerWorldEvent('rat-attack')))
  await page.waitForFunction(() => window.__game.simulation.getSnapshot().activeWorldEvents.some((e) => e.predatorRaid?.phase === 'fighting'), null, { timeout: 60000 }).catch(() => console.log('no fight'))
  const p = await page.evaluate(() => { const g = window.__game, e = g.simulation.getSnapshot().activeWorldEvents.find((e) => e.predatorRaid); if (!e) return null; const q = e.predatorRaid.predatorPosition; g.predatorRaidCameraFocus = null; g.cameraFocus.set(q.x, 2.8, q.z); g.cameraZoom = 1.3; g.updateCameraTransform(); return { x: q.x, z: q.z, phase: e.predatorRaid.phase, n: e.predatorRaid.participantStates.length } })
  console.log('raid', JSON.stringify(p)); await page.waitForTimeout(900)
  const xy = await page.evaluate(() => { const g = window.__game, r = g.ratPackVisual?.members[0].rat.root; if (!r) return null; const v = g.camera.position.clone(); r.getWorldPosition(v); v.y += 0.25; v.project(g.camera); const b = g.renderer.domElement.getBoundingClientRect(); return { x: b.left + (v.x + 1) / 2 * b.width, y: b.top + (1 - v.y) / 2 * b.height } })
  if (xy) await page.mouse.click(xy.x, xy.y)
  await page.waitForTimeout(1500); await shot('raid')
  console.log('inspected', JSON.stringify(await page.evaluate(() => window.__game.inspectedTarget)), await page.locator('[data-clan-root] h2').first().textContent().catch(() => ''))
}
