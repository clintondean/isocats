// Close-ups along every stream and pool in the clan's terrain, to check banks against the ground.
// STREAM_SHOTS (default 5) sets how many points along each stream are photographed. POOLS=0 skips pools.
// SPOTS="x,z;x,z" adds close-ups of those ground positions, for comparing the same place before and after a change.
export default async ({ page, shot, cam }) => {
  await page.evaluate(() => { window.__game.simulation.timeOfDay = 11 })
  const features = await page.evaluate(() => (window.__game.world.terrain.waterFeatures ?? []).map((f) => ({ id: f.id, kind: f.kind, points: f.points?.map((p) => ({ x: p.x, z: p.z })), center: f.center && { x: f.center.x, z: f.center.z } })))
  console.log('features', JSON.stringify(features.map((f) => [f.id, f.kind, f.points?.length])))
  await shot('default')
  for (const [i, spot] of (process.env.SPOTS ?? '').split(';').filter(Boolean).entries()) { const [x, z] = spot.split(',').map(Number); await cam({ x, z, zoom: 2.4 }); await page.waitForTimeout(2500); await shot(`spot-${i}`) }
  const count = Number(process.env.STREAM_SHOTS ?? 5)
  for (const f of features) {
    if (f.kind === 'stream') {
      for (let i = 0; i < count; i += 1) {
        const t = ((i + 0.5) / count) * (f.points.length - 1), k = Math.min(f.points.length - 2, Math.floor(t)), u = t - k
        const p = { x: f.points[k].x + (f.points[k + 1].x - f.points[k].x) * u, z: f.points[k].z + (f.points[k + 1].z - f.points[k].z) * u }
        await cam({ ...p, zoom: 2.4 }); await page.waitForTimeout(2500); await shot(`${f.id}-${i}`)
      }
    } else if (process.env.POOLS !== '0') {
      await cam({ ...f.center, zoom: 2.4 }); await page.waitForTimeout(2500); await shot(f.id)
    }
  }
}
