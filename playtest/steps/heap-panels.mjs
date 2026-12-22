// shadow, sky (any clan works): clicks each oddly-kinded landmark and prints what the info panel calls it.
// Expect no heap, cave, barn or fence to be called a "Lookout Rock" or "Reed Marker".
const IDS = {
  shadow: ['carrionplace-mound', 'carrionplace-heap-small', 'leader-rock', 'carrionplace-fence-west', 'thunderpath-tunnel'],
  sky: ['twoleg-dump', 'whispering-cave', 'skyrock', 'abandoned-twoleg-nest', 'twoleg-fence-south'],
  thunder: ['highrock', 'entrance-gorse-west', 'twoleg-fence-line', 'fourtrees-path'],
  river: ['leader-rock', 'reed-marker'],
  wind: ['outlook-rock', 'badger-set', 'farm-fence-west'],
}
export default async ({ page, shot, cam, clan }) => {
  await page.evaluate(() => { window.__game.simulation.timeOfDay = 11 })
  for (const id of IDS[clan] ?? []) {
    const p = await page.evaluate((id) => { const o = window.__game.simulation.getSnapshot().objects.find((o) => o.id === id); return o && { x: o.position.x, z: o.position.z, kind: o.kind, v: o.rockVariant ?? o.markerVariant } }, id)
    if (!p) { console.log(id, 'MISSING'); continue }
    await cam({ x: p.x, z: p.z, zoom: 1.1 }); await page.waitForTimeout(2000)
    const at = await page.evaluate((id) => { const g = window.__game, r = g.objectVisuals.get(id).root.position; const v = g.camera.position.clone().set(r.x, r.y + 0.9, r.z).project(g.camera); const b = g.renderer.domElement.getBoundingClientRect(); return { x: b.left + (v.x + 1) / 2 * b.width, y: b.top + (1 - v.y) / 2 * b.height } }, id)
    const picked = await page.evaluate((a) => window.__game.pickWorld(a.x, a.y), at)
    // Small or hollow landmarks can be missed by a click at their middle; the panel is what is under test.
    if (picked?.id === id) await page.mouse.click(at.x, at.y); else await page.evaluate((id) => window.__game.inspectTarget({ type: 'object', id }), id)
    await page.waitForTimeout(1200)
    const panel = await page.evaluate(() => { const t = (s) => document.querySelector(s)?.textContent?.trim().replace(/\s+/g, ' ') ?? null; return { mode: t('[data-panel-mode]'), title: t('[data-panel-title]'), overview: t('.inspection-overview-card .inspection-section-head strong'), interactions: [...document.querySelectorAll('.inspection-action-entry strong')].map((n) => n.textContent.trim()) } })
    console.log(id, JSON.stringify(p), picked?.id === id ? 'clicked' : 'inspected directly', JSON.stringify(panel))
    if (['carrionplace-mound', 'carrionplace-heap-small', 'twoleg-dump', 'whispering-cave', 'abandoned-twoleg-nest'].includes(id)) await shot('panel-' + id)
  }
  // The right-click menu shows the same kind label; null means the cat has nothing to do there, which is right for a heap.
  const heap = (IDS[clan] ?? []).find((id) => id.includes('heap') || id.includes('mound') || id.includes('dump'))
  if (heap) {
    const menu = await page.evaluate((id) => { const g = window.__game; const c = g.simulation.getSnapshot().cats.find((c) => c.role === 'warrior'); g.selectCat(c.id, false); g.showMenuForTarget(400, 300, { type: 'object', id }); return document.querySelector('.menu-header')?.textContent?.trim().replace(/\s+/g, ' ') ?? null }, heap)
    console.log('menu', heap, JSON.stringify(menu))
  }
}
