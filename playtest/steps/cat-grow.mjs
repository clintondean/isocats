// Ages a kit into an apprentice in place and checks the model is swapped for the next size up without errors.
export default async ({ page, shot, clan }) => {
  const r = await page.evaluate(async () => { const g = window.__game; const sim = g.simulation; const kit = sim.getSnapshot().cats.find((c) => c.role === 'kit'); if (!kit) return 'no kit'
    const before = g.catVisuals.get(kit.id).stage; const live = sim.getCat(kit.id); live.role = 'apprentice'; live.lifecycle.moonAge = 7; live.lifecycle.lifeStage = 'apprentice'
    await new Promise((res) => setTimeout(res, 600)); const v = g.catVisuals.get(kit.id)
    return { name: kit.name, before, after: v.stage, scale: v.root.scale.x, inScene: v.root.parent === g.scene, parts: g.partBatch.mesh.instanceCount ?? null } })
  console.log('GROW', clan, JSON.stringify(r)); await page.waitForTimeout(500); await shot('grown')
}
