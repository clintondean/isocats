// RiverClan stepping-stone crossing, close up: overview, each end, and a top-down look.
export default async ({ page, shot, cam }) => {
  await page.evaluate(() => { window.__game.simulation.timeOfDay = 11 })
  const stones = await page.evaluate(() => window.__game.simulation.getSnapshot().objects.filter((o) => o.kind === 'stepping-stone').map((o) => ({ id: o.id, x: +o.position.x.toFixed(2), y: +o.position.y.toFixed(2), z: +o.position.z.toFixed(2), r: +o.radius.toFixed(2) })))
  console.log('stones', JSON.stringify(stones))
  if (!stones.length) return
  const zs = stones.map((s) => s.z), xs = stones.map((s) => s.x)
  const mid = { x: (Math.min(...xs) + Math.max(...xs)) / 2, z: (Math.min(...zs) + Math.max(...zs)) / 2 }
  await cam({ ...mid, zoom: 1.4 }); await page.waitForTimeout(2500); await shot('crossing')
  await cam({ ...mid, zoom: 3 }); await page.waitForTimeout(2500); await shot('crossing-mid')
  const south = stones.reduce((a, b) => (b.z > a.z ? b : a)), north = stones.reduce((a, b) => (b.z < a.z ? b : a))
  await cam({ x: south.x, z: south.z, zoom: 3 }); await page.waitForTimeout(2500); await shot('crossing-south')
  await cam({ x: north.x, z: north.z, zoom: 3 }); await page.waitForTimeout(2500); await shot('crossing-north')
  await cam({ ...mid, zoom: 2.2, pitch: 1.35 }); await page.waitForTimeout(2500); await shot('crossing-top')
  await cam({ ...mid, zoom: 2.2, pitch: 0.72, dyaw: Math.PI }); await page.waitForTimeout(2500); await shot('crossing-back')
}
