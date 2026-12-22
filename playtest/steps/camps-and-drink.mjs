export default async ({ page, shot, cam, clan }) => {
  await page.evaluate(() => { window.__game.simulation.timeOfDay = 11 })
  await shot('default')
  const ids = { sky: ['abandoned-twoleg-nest','twoleg-dump'], river: ['apprentice-nest'], wind: ['warrior-nest-east'] }[clan] ?? []
  for (const id of ids) { const p = await page.evaluate((id) => { const o = window.__game.simulation.getSnapshot().objects.find((o) => o.id === id); return { x: o.position.x, z: o.position.z, r: o.radius, m: o.markerVariant, v: o.rockVariant } }, id)
    console.log(id, JSON.stringify(p)); await cam({ x: p.x, z: p.z, zoom: 0.95 }); await page.waitForTimeout(2500); await shot(id)
    if (id === 'abandoned-twoleg-nest') { await cam({ dyaw: Math.PI }); await page.waitForTimeout(2500); await shot(id + '-back') } }
  // Drink order by real clicks
  const r = await page.evaluate(() => { const g = window.__game; const c = g.simulation.cats.find((c) => c.role === 'warrior'); g.selectCat(c.id, true)
    for (const o of g.simulation.getSnapshot().objects.filter((o) => o.kind === 'water')) { g.cameraFocus.set(o.position.x, 2.8, o.position.z); g.updateCameraTransform(); g.renderer.render(g.scene, g.camera)
      const v = g.camera.position.clone().set(o.position.x, g.objectVisuals.get(o.id).root.position.y + 0.02, o.position.z).project(g.camera); const b = g.renderer.domElement.getBoundingClientRect(); const x = b.left + (v.x + 1) / 2 * b.width, y = b.top + (1 - v.y) / 2 * b.height; const hit = g.pickWorld(x, y); if (hit?.id === o.id) return { cat: c.name, water: o.id, x, y } } return null })
  console.log('water target', JSON.stringify(r)); if (r) { await page.mouse.click(r.x, r.y, { button: 'right' }); await page.waitForTimeout(1500); console.log('menu has drink:', /Drink/.test(await page.locator('body').innerText())); await shot('drink') }
}
