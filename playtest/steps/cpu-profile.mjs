// Script-side hot spots: a CPU profile of the running game, summed by function (self time).
// SECONDS=8 how long; SPEED=3 presses that speed key first; ZOOM=min|<number>; TOP=30 rows.
export default async ({ page, clan }) => {
  const seconds = Number(process.env.SECONDS ?? 8), top = Number(process.env.TOP ?? 30)
  await page.evaluate((z) => { const g = window.__game; g.simulation.nextWorldEventMs = 1e12; g.cameraFocus.set(0, 2.8, 0); g.cameraZoom = z === 'min' ? g.minimumCameraZoom : Number(z); g.updateCameraTransform() }, process.env.ZOOM ?? '0.58')
  if (process.env.SPEED) await page.keyboard.press(process.env.SPEED)
  await page.waitForTimeout(2500)
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 }); await cdp.send('Profiler.start')
  const f0 = await page.evaluate(() => { window.__fc = 0; const t = () => { window.__fc++; requestAnimationFrame(t) }; requestAnimationFrame(t); return 0 })
  await page.waitForTimeout(seconds * 1000)
  const frames = await page.evaluate(() => window.__fc)
  const { profile } = await cdp.send('Profiler.stop')
  const self = new Map(); const dt = profile.timeDeltas, ids = profile.samples; const byId = new Map(profile.nodes.map((n) => [n.id, n]))
  let total = 0, idle = 0
  for (let i = 0; i < ids.length; i++) { const n = byId.get(ids[i]); const ms = dt[i] / 1000; const name = n.callFrame.functionName || '(anonymous)'; if (name === '(idle)') { idle += ms; continue } if (name === '(program)') continue; total += ms; const key = `${name} ${n.callFrame.url.split('/').pop().split('?')[0]}:${n.callFrame.lineNumber + 1}`; self.set(key, (self.get(key) ?? 0) + ms) }
  console.log(`CPU ${clan} speed=${process.env.SPEED ?? 1} zoom=${process.env.ZOOM ?? 0.58}: ${frames} frames in ${seconds}s, script ${(total / frames).toFixed(2)} ms/frame`)
  for (const [k, v] of [...self].sort((a, b) => b[1] - a[1]).slice(0, top)) console.log(`  ${(v / frames).toFixed(3)} ms/frame  ${(v / total * 100).toFixed(1)}%  ${k}`)
}
