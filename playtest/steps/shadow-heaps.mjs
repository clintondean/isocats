export default async ({ page, shot, cam }) => {
  await page.evaluate(() => { window.__game.simulation.timeOfDay = 11 })
  for (const id of ['carrionplace-mound', 'carrionplace-heap-small']) {
    const p = await page.evaluate((id) => { const o = window.__game.simulation.getSnapshot().objects.find((o) => o.id === id); return { x: o.position.x, z: o.position.z, r: o.radius, v: o.rockVariant } }, id)
    await cam({ x: p.x, z: p.z, zoom: 1.1 }); await page.waitForTimeout(2000)
    const at = await page.evaluate((id) => { const g = window.__game, r = g.objectVisuals.get(id).root.position; const v = g.camera.position.clone().set(r.x, r.y + 0.9, r.z).project(g.camera); const b = g.renderer.domElement.getBoundingClientRect(); return { x: b.left + (v.x + 1) / 2 * b.width, y: b.top + (1 - v.y) / 2 * b.height } }, id)
    console.log(id, JSON.stringify(p), JSON.stringify(await page.evaluate((a) => window.__game.pickWorld(a.x, a.y), at))); await page.mouse.click(at.x, at.y); await page.waitForTimeout(1200)
    console.log('inspected', JSON.stringify(await page.evaluate(() => window.__game.inspectedTarget))); await shot(id)
  }
}
