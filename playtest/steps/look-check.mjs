// Close-ups of cats and prey plus a wide shot, and a click test on every cat, to confirm batching changed nothing visible.
export default async ({ page, shot, cam, clan }) => {
  await page.evaluate(() => { const g = window.__game; g.simulation.timeOfDay = 11; g.simulation.nextWorldEventMs = 1e12 })
  const info = await page.evaluate(() => { const s = window.__game.simulation.getSnapshot(); return { cats: s.cats.filter((c) => c.lifeState === 'living').map((c) => ({ id: c.id, x: c.position.x, z: c.position.z })), prey: s.prey.filter((p) => p.available).slice(0, 40).map((p) => ({ id: p.id, kind: p.kind, x: p.position.x, z: p.position.z })) } })
  await shot('wide')
  for (const c of info.cats.slice(0, Number(process.env.CATS ?? 3))) { await cam({ x: c.x, z: c.z, zoom: 2.4 }); await page.waitForTimeout(900); const p = await page.evaluate((id) => window.__game.simulation.getCat(id).position, c.id); await cam({ x: p.x, z: p.z, zoom: 2.4 }); await page.waitForTimeout(300); await shot('cat-' + c.id) }
  const kinds = new Set()
  for (const p of info.prey) { if (kinds.has(p.kind) || kinds.size >= 4) continue; kinds.add(p.kind); await cam({ x: p.x, z: p.z, zoom: 2.4 }); await page.waitForTimeout(700); await shot('prey-' + p.kind) }
  await cam({ x: 0, z: 0, zoom: 0.58 }); await page.waitForTimeout(500)
  const picks = await page.evaluate(() => { const g = window.__game; g.scene.updateMatrixWorld(); const b = g.renderer.domElement.getBoundingClientRect(); let hit = 0, total = 0; const miss = []
    for (const c of g.simulation.getSnapshot().cats) { if (c.lifeState !== 'living') continue; const v = g.catVisuals.get(c.id); const w = g.camera.position.clone(); v.body.getWorldPosition(w); w.project(g.camera); if (Math.abs(w.x) > 0.95 || Math.abs(w.y) > 0.95) continue; total++; const t = g.pickWorld(b.left + (w.x + 1) / 2 * b.width, b.top + (1 - w.y) / 2 * b.height); if (t?.type === 'cat') hit++; else miss.push(c.name + '->' + (t ? t.type + ':' + t.id : 'nothing')) }
    return { hit, total, miss } })
  console.log('PICK', clan, JSON.stringify(picks))
}
